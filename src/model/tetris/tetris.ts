import { OkPacket, ResultSetHeader } from "mysql2";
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
    this.GRID_HEIGHT = Math.floor(height);
    this.GRID_WIDTH = Math.floor(width);

    function createTablesIfNotExists() {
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

      Promise.all([createTetrisGameTable, createScoresTable])
        .then(() => {
          console.log(
            "created tetris model and table: this message should only appear once"
          );
        })
        .catch((error) => {
          console.error("Error creating tables:", error);
          throw error;
        });
    }
  }

  startAndGetId = async (
    userAddress: string,
    contestant: number
  ): Promise<Created> => {


    const gameIdentifierString = `${userAddress}_${contestant}`;
    const game_identifier = encryptor.encrypt(
      Buffer.from(gameIdentifierString)
    );

    // Insert record into tetris_game table
    const tetrisGameQuery = `INSERT INTO tetris_game (user_address, contestant, game_identifier, start_time) VALUES (?, ?, ?, ?)`;
    const gameInsertResult = await new Promise<ResultSetHeader>((resolve, reject) => {
      connection.query(
        tetrisGameQuery,
        [userAddress, contestant, game_identifier, Date.now()],
        (error, results) => {
          if (error) {
            console.error("Error creating tetris_game record:", error);
            reject(error);
            return;
          }
          resolve(results as ResultSetHeader);
        }
      );
    });

    const gameId = gameInsertResult.insertId;

    // Store the grid in the gameIdToGrid map
    this.gameIdToGrid.set(gameId, this.createEmptyGrid());

    return { gameId, gameIdentifier: game_identifier };
  };

  async getScoreForContestant(contestant: number): Promise<Score | undefined> {
    try {


      return new Promise<Score | undefined>((resolve, reject) => {
        const getScoreQuery = `SELECT total_score, play_time FROM tetris_game WHERE contestant = ?`;
        connection.query(getScoreQuery, [contestant], (error, results) => {
          if (error) {
            console.error("Error retrieving Tetris game score:", error);
            reject(error);
            return;
          }

          if (results && (Array.isArray(results) && results.length > 0)) {
            const { total_score, play_time } = results[0] as Score;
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
    const { Tetromino: newTetromino, shape } = this.createRandomTetromino();

    const { gameGrid, cellOnGrid } = this.insertTetrominoAndGetUpdatedGrid(
      gameId,
      newTetromino
    );

    //reset actions so new actions aren't carried forward to the new block
    this.gameIdToActions.set(gameId, []);
    this.gameIdtoActivePiece.set(gameId, {
      cellOnGrid,
      rotationIndex: 0,
      shape,
    });

    return gameGrid;
  }

  softDrop(gameId: number): Grid | "cannotMoveDown" {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);

    if (!currentPieceState)
      throw new Error(`softDrop: no active piece found for ${gameId}`);

    const canMoveDown = this.canTetrominoMoveDown(gameId);

    if (!canMoveDown) {
      return "cannotMoveDown";
    }

    // Get the current grid
    const clearedGrid = this.clearCurrentTetromino(gameId, "save");

    const updatedGrid = structuredClone(clearedGrid); // remember to clone it so it doesn't reference the same array

    const color = TETROMINOES[currentPieceState.shape].color;

    let newCellOnGrid: Grid = this.createEmptyGrid();

    // Update the grid with the tetromino in the new position
    for (let row = 0; row < currentPieceState.cellOnGrid.length; row++) {
      for (let col = 0; col < currentPieceState.cellOnGrid[row].length; col++) {
        if (currentPieceState.cellOnGrid[row][col] !== null) {
          updatedGrid[row + 1][col] = color;
          newCellOnGrid[row + 1][col] = color;
        }
      }
    }

    // Update the piece state
    this.gameIdtoActivePiece.set(gameId, {
      ...currentPieceState,
      cellOnGrid: newCellOnGrid,
    });

    // Update the grid in the map
    this.gameIdToGrid.set(gameId, updatedGrid);

    return updatedGrid;
  }

  rotateActiveTetrimino(gameId: number): Grid | "invalid rotation" {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);
    if (!currentPieceState)
      throw new Error(`rotateActiveTetrimino: invalid game id ${gameId}`);

    if (currentPieceState.shape === "O") return "invalid rotation";

    const { rotationIndex, shape, cellOnGrid } = currentPieceState;

    // Compute the next rotation index
    const nextRotationIndex =
      (rotationIndex + 1) % TETROMINOES[shape].rotations.length;

    // Get the tetrimino
    const tetrimino = TETROMINOES[shape];
    const orientedTetrimino = tetrimino.rotations[nextRotationIndex];

    // Clear the current tetrimino from the grid
    const SimulatedClearedGrid = this.clearCurrentTetromino(gameId, "simulate");

    // Create a new cellOnGrid for the rotated tetrimino
    const newCellOnGrid: Grid = this.createEmptyGrid();

    for (let i = 0; i < cellOnGrid.length; i++) {
      for (let j = 0; j < cellOnGrid[i].length; j++) {
        if (cellOnGrid[i][j] !== null) {
          // Compute the new rotated position of the cell
          const newRow = j;
          const newCol = orientedTetrimino[0].length - 1 - i;
          newCellOnGrid[newRow][newCol] = tetrimino.color;
        }
      }
    }

    // Check if the new position is valid for each cell in newCellOnGrid
    for (let row = 0; row < newCellOnGrid.length; row++) {
      for (let col = 0; col < newCellOnGrid[row].length; col++) {
        if (
          newCellOnGrid[row][col] !== null &&
          (!this.isValidPosition(row, col, SimulatedClearedGrid) ||
            SimulatedClearedGrid[row][col] !== null)
        ) {
          return "invalid rotation";
        }
      }
    }

    // Update the rotation index of the active tetrimino
    currentPieceState.rotationIndex = nextRotationIndex;
    currentPieceState.cellOnGrid = newCellOnGrid;
    this.gameIdtoActivePiece.set(gameId, currentPieceState);

    // Update the grid with the tetrimino in the new position
    const updatedGrid = SimulatedClearedGrid;
    for (let i = 0; i < newCellOnGrid.length; i++) {
      for (let j = 0; j < newCellOnGrid[i].length; j++) {
        if (newCellOnGrid[i][j] !== null) {
          updatedGrid[i][j] = tetrimino.color;
        }
      }
    }

    // Update the grid in the map
    this.gameIdToGrid.set(gameId, updatedGrid);

    return updatedGrid;
  }

  moveActiveTetrominoAndUpdateGrid(
    gameId: number,
    moveDirection: "left" | "right"
  ): Grid | "cannotMoveSideways" {
    const prevPieceState = this.gameIdtoActivePiece.get(gameId);

    if (!prevPieceState)
      throw new Error(
        `moveActiveTetrominoandUpdateGrid: no active piece found for ${gameId}`
      );

    const canMoveSideways = this.canTetrominoMoveSideways(
      gameId,
      moveDirection
    );

    if (!canMoveSideways) {
      return "cannotMoveSideways";
    }

    // Clear the current piece from the grid
    const clearedGrid = this.clearCurrentTetromino(gameId, "save");

    const updatedGrid = structuredClone(clearedGrid);

    let offsetX: number = moveDirection === "left" ? -1 : 1;

    // Update the piece state and the game grid
    for (let row = 0; row < prevPieceState.cellOnGrid.length; row++) {
      for (let col = 0; col < prevPieceState.cellOnGrid[0].length; col++) {
        if (prevPieceState.cellOnGrid[row][col]) {
          let newCol = col + offsetX;
          updatedGrid[row][newCol] = TETROMINOES[prevPieceState.shape].color;

          // Update the cellOnGrid property as well
          prevPieceState.cellOnGrid[row][newCol] =
            prevPieceState.cellOnGrid[row][col];
          prevPieceState.cellOnGrid[row][col] = null;
        }
      }
    }

    this.gameIdtoActivePiece.set(gameId, prevPieceState);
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

    const { cellOnGrid } = currentPieceState;

    let offset: number;
    if (direction === "left") {
      offset = -1;
    } else {
      offset = 1;
    }

    for (let row = 0; row < cellOnGrid.length; row++) {
      for (let col = 0; col < cellOnGrid[0].length; col++) {
        if (cellOnGrid[row][col] !== null) {
          const newCol = col + offset;
          // Use isValidPosition to check if the new position is valid
          if (!this.isValidPosition(row, newCol, currentGrid)) {
            return false;
          }
        }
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

  protected clearCurrentTetromino(
    gameId: number,
    simulateOrSave: "save" | "simulate"
  ): Grid {
    const currentPieceState = this.gameIdtoActivePiece.get(gameId);
    const currentGrid = this.gameIdToGrid.get(gameId);

    if (!currentPieceState || !currentGrid)
      throw new Error(`clearCurrentTetromino: invalid game id ${gameId}`);

    const clearedGrid = structuredClone(currentGrid);

    // Clear the current tetrimino from the grid using cellOnGrid
    for (let i = 0; i < currentPieceState.cellOnGrid.length; i++) {
      for (let j = 0; j < currentPieceState.cellOnGrid[0].length; j++) {
        if (currentPieceState.cellOnGrid[i][j]) {
          clearedGrid[i][j] = null;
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

    const { shape } = currentPieceState;

    // Get the next rotation shape of the tetromino
    const nextRotatedTetromino =
      TETROMINOES[shape].rotations[nextRotationIndex];

    for (let i = 0; i < nextRotatedTetromino.length; i++) {
      for (let j = 0; j < nextRotatedTetromino[i].length; j++) {
        if (nextRotatedTetromino[i][j] === 1) {
          const row = i;
          const col = j;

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

    if (!currentPieceState)
      throw "gameId for checking canTetrominoMoveDown invalid";

    const { cellOnGrid } = currentPieceState;

    // Create a version of the grid that doesn't include the currently active tetromino
    const clearedGrid = this.clearCurrentTetromino(gameId, "simulate");

    // Check if the new position is valid for each cell
    for (let row = 0; row < cellOnGrid.length; row++) {
      for (let col = 0; col < cellOnGrid[row].length; col++) {
        if (cellOnGrid[row][col] !== null) {
          // Check if cell below is inside grid bounds and not occupied
          if (!this.isValidPosition(row + 1, col, clearedGrid)) {
            return false;
          }
        }
      }
    }

    return true;
  }

  // Insert new tetromino nito grid. Rotation index will alays be 0 for new tetromino
  protected insertTetrominoAndGetUpdatedGrid(
    gameId: number,
    tetromino: Tetromino
  ): { gameGrid: Grid; cellOnGrid: Grid } {
    const tetriminoArray = tetromino.rotations[0];

    const startRow = 0; // Top row of the grid
    const startCol = Math.floor(
      (this.GRID_WIDTH - tetriminoArray[0].length) / 2
    ); // Center column of the grid

    const prevGrid = this.gameIdToGrid.get(gameId);

    if (prevGrid) {
      // Copy the previous grid to update it with the new tetromino
      const updatedGrid: Grid = [...prevGrid];

      const cellOnGrid = this.createEmptyGrid();

      // Insert the tetromino into the grid and update the cells occupied on grid
      for (let row = 0; row < tetriminoArray.length; row++) {
        const gridRow = updatedGrid[startRow + row];
        const tetrominoRow = tetriminoArray[row];

        for (let col = 0; col < tetrominoRow.length; col++) {
          const cellValue = tetrominoRow[col];
          const gridCol = startCol + col;

          // Update the cell value in the grid with the tetromino color
          gridRow[gridCol] = cellValue === 1 ? tetromino.color : null;

          // Update the cells occupied on grid
          cellOnGrid[startRow + row][startCol + col] =
            cellValue === 1 ? tetromino.color : null;
        }
      }

      // Store the updated grid in the map
      this.gameIdToGrid.set(gameId, updatedGrid);

      return { gameGrid: updatedGrid, cellOnGrid };
    }

    throw new Error(`Grid with ID ${gameId} not found.`);
  }

  // Function to create a random tetromino
  protected createRandomTetromino(): {
    Tetromino: Tetromino;
    shape: TetrominoShapes;
  } {
    // Randomly select a tetromino
    const keys = Object.keys(TETROMINOES) as TetrominoShapes[];
    const randomKey = keys[Math.floor(Math.random() * keys.length)];
    return { Tetromino: TETROMINOES[randomKey], shape: randomKey };
  }

  createEmptyGrid = (): Grid => {
    const matrix: null[][] = [];

    for (let i = 0; i < this.GRID_HEIGHT; i++) {
      matrix[i] = new Array(this.GRID_WIDTH).fill(null);
    }

    return matrix;
  };
}
