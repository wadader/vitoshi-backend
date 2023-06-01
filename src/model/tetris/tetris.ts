import { OkPacket } from "mysql";
import { connection } from "../../database/database";
import {
  ActiveTetriminoState,
  TETROMINOES,
  Created,
  Grid,
  Score,
  Tetromino,
  TetrominoShapes,
  Row,
  Actions,
} from "../../types/tetris";
import { encryptor } from "../../utils/Encryption";

export class Tetris {
  protected readonly GRID_HEIGHT: number;
  protected readonly GRID_WIDTH: number;
  protected readonly gameIdtoActivePiece: Map<number, ActiveTetriminoState> =
    new Map();
  protected readonly gameIdToGrid: Map<number, Grid> = new Map();
  readonly gameIdToTickSpeed = new Map<number, number>();
  readonly gameIdToActions = new Map<number, Actions[]>();

  constructor(height: number, width: number) {
    console.log("creating tetris model: this message should only appear once");
    this.GRID_HEIGHT = Math.floor(height);
    this.GRID_WIDTH = Math.floor(width);
  }

  async startAndGetId(
    userAddress: string,
    contestant: number
  ): Promise<Created> {
    await this.createTablesIfNotExists();

    const gameIdentifierString = `${userAddress}_${contestant}`;
    const game_identifier = encryptor.encrypt(
      Buffer.from(gameIdentifierString)
    );

    // Insert record into tetris_game table
    const tetrisGameQuery = `INSERT INTO tetris_game (user_address, contestant, game_identifier, start_time) VALUES (?, ?, ?, ?)`;
    const gameInsertResult = await new Promise<OkPacket>((resolve, reject) => {
      connection.query(
        tetrisGameQuery,
        [userAddress, contestant, game_identifier, Date.now()],
        (error, results) => {
          if (error) {
            console.error("Error creating tetris_game record:", error);
            reject(error);
            return;
          }
          resolve(results);
        }
      );
    });

    const gameId = gameInsertResult.insertId;

    // Create a blank grid for the game
    const grid: Grid = [];
    for (let row = 0; row < this.GRID_HEIGHT; row++) {
      const rowData: Row = [];
      for (let col = 0; col < this.GRID_WIDTH; col++) {
        rowData.push(null);
      }
      grid.push(rowData);
    }

    // Store the grid in the gameIdToGrid map
    this.gameIdToGrid.set(gameId, grid);

    return { gameId, gameIdentifier: game_identifier };
  }

  async getScoreForContestant(contestant: number): Promise<Score | undefined> {
    try {
      await this.createTablesIfNotExists();

      return new Promise<Score | undefined>((resolve, reject) => {
        const getScoreQuery = `SELECT total_score, play_time FROM tetris_game WHERE contestant = ?`;
        connection.query(getScoreQuery, [contestant], (error, results) => {
          if (error) {
            console.error("Error retrieving Tetris game score:", error);
            reject(error);
            return;
          }

          if (results.length > 0) {
            const { total_score, play_time } = results[0];
            resolve({ total_score, play_time });
          } else {
            resolve(undefined);
          }
        });
      });
    } catch (error) {
      console.error("Error getting Tetris game score:", error);
      throw error;
    }
  }

  generateTetrominoAndGetUpdatedGrid(gameId: number) {
    const newTetromino = this.createRandomTetromino();

    const rotationIndex = 0;
    const newTetromino_Oriented = newTetromino.rotations[rotationIndex];

    // Determine the starting row and column
    const startRow = 0;
    const startCol = Math.floor(
      (this.GRID_WIDTH - newTetromino_Oriented.length) / 2
    );

    const newShapeLetter = this.findTetriminoLetter(newTetromino);

    const pieceWidth = newTetromino_Oriented[0].length; // Width of the tetromino's current rotation
    const leftCol = startCol; // Left-most column is just the starting column
    const rightCol = startCol + pieceWidth - 1; // Right-most column is the starting column plus the piece's width minus 1

    // Store the current game state in memory
    this.gameIdtoActivePiece.set(gameId, {
      shape: newShapeLetter,
      rotationIndex,
      bottomRow: startRow,
      leftCol,
      rightCol,
    });

    const updatedGrid = this.insertTetrominoAndGetUpdatedGrid(
      gameId,
      newTetromino
    );

    //reset actions so new actions aren't carried forward to the new block
    this.gameIdToActions.set(gameId, []);
    return updatedGrid;
  }

  softDrop(gameId: number): Grid | "cannotMoveDown" {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);

    if (!currentPieceState)
      throw new Error(`softDrop: no active piece found for ${gameId}`);

    const { shape, rotationIndex, bottomRow, leftCol } = currentPieceState;
    const nextRow = bottomRow + 1;

    const canMoveDown = this.canTetrominoMoveDown(gameId);

    if (!canMoveDown) {
      return "cannotMoveDown";
    }

    // Get the current grid
    const clearedGrid = this.clearCurrentTetrimino(gameId, "save");

    const updatedGrid = clearedGrid;

    // Get the tetromino
    const tetromino = TETROMINOES[shape];
    const orientedTetromino = tetromino.rotations[rotationIndex];

    // Update the grid with the tetromino in the new position
    for (let i = 0; i < orientedTetromino.length; i++) {
      for (let j = 0; j < orientedTetromino[i].length; j++) {
        if (orientedTetromino[i][j] === 1) {
          const row = nextRow + i;
          const col = leftCol + j;

          updatedGrid[row][col] = tetromino.color;
        }
      }
    }

    // Update the piece state
    currentPieceState.bottomRow = nextRow;
    this.gameIdtoActivePiece.set(gameId, currentPieceState);

    // Update the grid in the map
    this.gameIdToGrid.set(gameId, updatedGrid);

    return updatedGrid;
  }

  rotateActiveTetrimino(gameId: number): Grid | "invalid rotation" {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);
    if (!currentPieceState)
      throw new Error(`rotateActiveTetrimino: invalid game id ${gameId}`);

    if (currentPieceState.shape === "O") return "invalid rotation";

    const { rotationIndex, shape, bottomRow, leftCol } = currentPieceState;

    // Compute the next rotation index
    const nextRotationIndex =
      (rotationIndex + 1) % TETROMINOES[shape].rotations.length;
    // Clear the current tetrimino from the grid

    const SimulatedClearedGrid = this.clearCurrentTetrimino(gameId, "simulate");

    // Check if the rotation is valid
    if (
      !this.isValidRotation(gameId, nextRotationIndex, SimulatedClearedGrid)
    ) {
      console.log("Rotation is not valid");
      return "invalid rotation";
    }

    // Update the rotation index of the active tetrimino
    currentPieceState.rotationIndex = nextRotationIndex;
    this.gameIdtoActivePiece.set(gameId, currentPieceState);

    // Get the tetrimino
    const tetrimino = TETROMINOES[shape];
    const orientedTetrimino = tetrimino.rotations[nextRotationIndex];

    // Clone the grid
    const updatedGrid = SimulatedClearedGrid;

    // Update the grid with the tetrimino in the new orientation
    for (let i = 0; i < orientedTetrimino.length; i++) {
      for (let j = 0; j < orientedTetrimino[i].length; j++) {
        if (orientedTetrimino[i][j] === 1) {
          const row = bottomRow + i;
          const col = leftCol + j;

          if (this.isValidPosition(row, col, updatedGrid)) {
            updatedGrid[row][col] = tetrimino.color;
          }
        }
      }
    }

    // Update the grid in the map
    this.gameIdToGrid.set(gameId, updatedGrid);

    return updatedGrid;
  }

  moveActiveTetrominoandUpdateGrid(
    gameId: number,
    moveDirection: "left" | "right"
  ): Grid | "cannotMoveSideways" {
    const prevPieceState = this.gameIdtoActivePiece.get(gameId);

    if (!prevPieceState)
      throw new Error(
        `moveActiveTetrominoandUpdateGrid: no active piece found for ${gameId}`
      );

    const { shape, rotationIndex, bottomRow, leftCol, rightCol } =
      prevPieceState;

    const canMoveSideways = this.canTetrominoMoveSideways(
      gameId,
      moveDirection
    );

    if (!canMoveSideways) {
      return "cannotMoveSideways";
    }

    // Clear the current piece from the grid
    const clearedGrid = this.clearCurrentTetrimino(gameId, "save");

    const newLeftCol = moveDirection === "left" ? leftCol - 1 : leftCol + 1;
    const newRightCol = moveDirection === "left" ? rightCol - 1 : rightCol + 1;

    // Update the piece state
    this.gameIdtoActivePiece.set(gameId, {
      shape: shape,
      rotationIndex: rotationIndex,
      bottomRow: bottomRow,
      leftCol: newLeftCol,
      rightCol: newRightCol,
    });

    // Place the tetromino back on the grid at the new location
    const updatedPieceState = this.gameIdtoActivePiece.get(gameId);
    if (!updatedPieceState)
      throw "moveActiveTetrominoandUpdateGrid,:gameId invalid for updated piece";

    const updatedGrid = clearedGrid;

    const movedTetromino =
      TETROMINOES[updatedPieceState.shape].rotations[
        updatedPieceState.rotationIndex
      ];

    for (let row = 0; row < movedTetromino.length; row++) {
      for (let col = 0; col < movedTetromino[0].length; col++) {
        if (movedTetromino[row][col] !== 0) {
          updatedGrid[updatedPieceState.bottomRow - row][
            updatedPieceState.leftCol + col
          ] = TETROMINOES[updatedPieceState.shape].color;
        }
      }
    }

    // Update the game grid
    this.gameIdToGrid.set(gameId, updatedGrid);

    return updatedGrid;
  }

  protected canTetrominoMoveSideways(
    gameId: number,
    direction: "left" | "right"
  ): boolean {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);
    const currentGrid = this.gameIdToGrid.get(gameId);

    if (!currentPieceState || !currentGrid)
      throw "gameId for checking canTetrominoMoveSideways invalid";

    const { shape, rotationIndex, bottomRow, leftCol, rightCol } =
      currentPieceState;
    const tetromino = TETROMINOES[shape].rotations[rotationIndex];

    const nextCol = direction === "left" ? leftCol - 1 : rightCol + 1;

    // Compute sideCells
    const sideCells: number[] = Array(tetromino.length).fill(-1);

    // Compute sideCells for left or right
    if (direction === "left") {
      for (let row = 0; row < tetromino.length; row++) {
        for (let col = 0; col < tetromino[row].length; col++) {
          if (
            tetromino[row][col] === 1 &&
            (sideCells[row] === -1 || col < sideCells[row])
          ) {
            sideCells[row] = col;
          }
        }
      }
    } else {
      for (let row = 0; row < tetromino.length; row++) {
        for (let col = tetromino[row].length - 1; col >= 0; col--) {
          if (
            tetromino[row][col] === 1 &&
            (sideCells[row] === -1 || col > sideCells[row])
          ) {
            sideCells[row] = col;
          }
        }
      }
    }

    // Check if the new position is valid for each side cell
    for (let row = 0; row < sideCells.length; row++) {
      const cellRow = bottomRow + row;
      const cellCol = nextCol;

      const isValid = this.isValidPosition(cellRow, cellCol, currentGrid);
      if (!isValid) {
        return false;
      }
    }

    return true;
  }

  protected isValidPosition(row: number, col: number, grid: Grid): boolean {
    // Check if the position is within the bounds of the grid
    if (row < 0 || row >= grid.length || col < 0 || col >= grid[0].length) {
      return false;
    }

    // Check if the position on the grid is empty
    if (grid[row][col] !== null) {
      return false;
    }

    return true;
  }

  protected clearCurrentTetrimino(
    gameId: number,
    simulateOrSave: "save" | "simulate"
  ): Grid {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);
    const currentGrid = this.gameIdToGrid.get(gameId);

    if (!currentPieceState || !currentGrid)
      throw new Error(`clearCurrentTetrimino: invalid game id ${gameId}`);

    const { shape, rotationIndex, bottomRow, leftCol } = currentPieceState;

    const clearedGrid = structuredClone(currentGrid);

    // Get the tetrimino
    const tetrimino = TETROMINOES[shape];
    const orientedTetromino = tetrimino.rotations[rotationIndex];

    // Clear the current tetromino from the grid
    for (let i = 0; i < orientedTetromino.length; i++) {
      for (let j = 0; j < orientedTetromino[i].length; j++) {
        if (orientedTetromino[i][j] === 1) {
          const row = bottomRow + i;
          const col = leftCol + j;
          clearedGrid[row][col] = null;
        }
      }
    }
    if (simulateOrSave === "save") this.gameIdToGrid.set(gameId, clearedGrid);

    return clearedGrid;
  }

  protected isValidRotation(
    gameId: number,
    nextRotationIndex: number,
    forGrid: Grid
  ): boolean {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);

    if (!currentPieceState)
      throw new Error(`isValidRotation: invalid game id ${gameId}`);

    const { shape, bottomRow, leftCol } = currentPieceState;

    // Get the next rotation shape of the tetromino
    const nextRotatedTetromino =
      TETROMINOES[shape].rotations[nextRotationIndex];

    for (let i = 0; i < nextRotatedTetromino.length; i++) {
      for (let j = 0; j < nextRotatedTetromino[i].length; j++) {
        if (nextRotatedTetromino[i][j] === 1) {
          const row = bottomRow + i;
          const col = leftCol + j;

          // Check if the new rotated shape collides with existing cells or goes beyond the grid boundaries
          if (!this.isValidPosition(row, col, forGrid)) {
            return false;
          }
        }
      }
    }

    return true;
  }

  protected findTetriminoLetter(newTetromino: Tetromino): TetrominoShapes {
    let matchingT = Object.entries(TETROMINOES).find(
      (t) => t[1].color === newTetromino.color
    );
    if (!matchingT) throw "tetromino incorrectly generated";
    return matchingT[0] as TetrominoShapes;
  }

  protected canTetrominoMoveDown(gameId: number): boolean {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);
    const currentGrid = this.gameIdToGrid.get(gameId);

    if (!currentPieceState || !currentGrid)
      throw "gameId for checking canTetrominoMoveDown invalid";

    const { shape, rotationIndex, bottomRow, leftCol, rightCol } =
      currentPieceState;
    const tetromino = TETROMINOES[shape].rotations[rotationIndex];

    const nextRow = bottomRow + 1;

    // Initialize bottomCells
    const bottomCells: number[] = Array(tetromino[0].length).fill(-1);

    // Compute bottomCells
    for (let row = tetromino.length - 1; row >= 0; row--) {
      for (let col = 0; col < tetromino[0].length; col++) {
        if (tetromino[row][col] === 1 && row > bottomCells[col]) {
          bottomCells[col] = row;
        }
      }
    }

    // Check if the new position is valid for each bottom cell
    for (let col = 0; col < bottomCells.length; col++) {
      const cellRow = nextRow + bottomCells[col];
      const cellCol = leftCol + col;

      const isValid = this.isValidPosition(cellRow, cellCol, currentGrid);
      if (!isValid) {
        return false;
      }
    }

    return true;
  }

  // Insert new tetromino nito grid. Rotation index will alays be 0 for new tetromino
  protected insertTetrominoAndGetUpdatedGrid(
    gameId: number,
    tetromino: Tetromino
  ): Grid {
    const tetriminoArray = tetromino.rotations[0];

    const startRow = 0; // Top row of the grid
    const startCol = Math.floor((this.GRID_WIDTH - tetriminoArray.length) / 2); // Center column of the grid

    const prevGrid = this.gameIdToGrid.get(gameId);

    if (prevGrid) {
      // Copy the previous grid to update it with the new tetromino
      const updatedGrid: Grid = [...prevGrid];

      // Insert the tetromino into the grid
      for (let row = 0; row < tetriminoArray.length; row++) {
        const gridRow = updatedGrid[startRow + row];
        const tetrominoRow = tetriminoArray[row];

        for (let col = 0; col < tetrominoRow.length; col++) {
          const cellValue = tetrominoRow[col];
          const gridCol = startCol + col;

          // Update the cell value in the grid with the tetromino color
          gridRow[gridCol] = cellValue === 1 ? tetromino.color : null;
        }
      }

      // Store the updated grid in the map
      this.gameIdToGrid.set(gameId, updatedGrid);

      return updatedGrid;
    }

    throw new Error(`Game with ID ${gameId} not found.`);
  }

  // Function to create a random tetromino
  protected createRandomTetromino(): Tetromino {
    // Randomly select a tetromino
    const keys = Object.keys(TETROMINOES) as TetrominoShapes[];
    const randomKey = keys[Math.floor(Math.random() * keys.length)];
    return TETROMINOES[randomKey];
  }

  protected async createTablesIfNotExists(): Promise<void> {
    try {
      const createTetrisGameTable = new Promise<void>((resolve, reject) => {
        const createTetrisGameTableQuery = `CREATE TABLE IF NOT EXISTS tetris_game (
              game_id INT PRIMARY KEY AUTO_INCREMENT,
              user_address VARCHAR(255) NOT NULL,
              contestant INT NOT NULL,
              start_time BIGINT NOT NULL,
              end_time BIGINT,
              play_time BIGINT,
              total_score INT NOT NULL DEFAULT 0,
              is_tetris_running BOOLEAN NOT NULL DEFAULT TRUE,
              level INT,
              times_scored INT,
              game_identifier VARBINARY(200),
              CONSTRAINT uc_contestant UNIQUE (contestant),
              CONSTRAINT uc_game_identifier UNIQUE (game_identifier)
            )`;

        connection.query(createTetrisGameTableQuery, (error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      const createScoresTable = new Promise<void>((resolve, reject) => {
        const createScoresTableQuery = `CREATE TABLE IF NOT EXISTS tetris_scores (
              score_id INT PRIMARY KEY AUTO_INCREMENT,
              game_id INT,
              score INT NOT NULL,
              timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (game_id) REFERENCES tetris_game(game_id)
            )`;

        connection.query(createScoresTableQuery, (error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });

      await Promise.all([createTetrisGameTable, createScoresTable]);
    } catch (error) {
      console.error("Error creating tables:", error);
    }
  }
}
