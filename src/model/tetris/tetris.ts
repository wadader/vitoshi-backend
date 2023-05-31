import { OkPacket } from "mysql";
import { connection } from "../../database/database";
import {
  TETROMINOES,
  TetrisCreated,
  TetrisGrid,
  TetrisScore,
  Tetromino,
  TetrominoShapes,
} from "../../types/tetris";
import { encryptor } from "../../utils/Encryption";

interface GameState {
  currentTetrominoShape: TetrominoShapes;
  currentTetrominoRow: number;
  currentTetrominoCol: number;
}

export class Tetris {
  protected readonly GRID_HEIGHT: number;
  protected readonly GRID_WIDTH: number;
  protected readonly gameIdtoActivePieceMap: Map<number, GameState> = new Map(); // Map of gameId to GameState
  readonly gameIdToTickTimerMap = new Map<number, NodeJS.Timer>();
  readonly gameIdToTickSpeedMap = new Map<number, number>();

  constructor(height: number, width: number) {
    console.log("creating tetris model: this message should only appear once");
    this.GRID_HEIGHT = Math.floor(height);
    this.GRID_WIDTH = Math.floor(width);
  }

  async startAndGetId(
    userAddress: string,
    contestant: number
  ): Promise<TetrisCreated> {
    const gameIdentifierString = `${userAddress}_${contestant}`;
    const game_identifier = encryptor.encrypt(
      Buffer.from(gameIdentifierString)
    );

    // Insert record into tetris_game table
    const tetrisGameQuery = `INSERT INTO tetris_game (user_address, contestant, game_identifier,start_time) VALUES (?, ?, ?, ?)`;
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

    // Insert records into tetris_grid table for each cell
    const tetrisGridQuery = `INSERT INTO tetris_grid (game_id, row_index, col_index) VALUES ?`;
    const values: Array<[number, number, number]> = [];
    for (let row = 0; row < this.GRID_HEIGHT; row++) {
      for (let col = 0; col < this.GRID_WIDTH; col++) {
        values.push([gameId, row, col]);
      }
    }

    await new Promise<void>((resolve, reject) => {
      connection.query(tetrisGridQuery, [values], (gridError) => {
        if (gridError) {
          console.error("Error creating tetris_grid records:", gridError);
          reject(gridError);
          return;
        }
        resolve();
      });
    });

    return { gameId, gameIdentifier: game_identifier };
  }

  async getScoreForContestant(
    contestant: number
  ): Promise<TetrisScore | undefined> {
    try {
      await this.createTablesIfNotExists();

      return new Promise<TetrisScore | undefined>((resolve, reject) => {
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

  async generateTetrominoAndGetUpdatedGrid(gameId: number) {
    const newTetromino = this.createRandomTetromino();

    // Determine the starting row and column
    const startRow = 0;
    const startCol = Math.floor(
      (this.GRID_WIDTH - newTetromino.shape[0].length) / 2
    );
    let matchingT = Object.entries(TETROMINOES).find(
      (t) => t[1].color === newTetromino.color
    );
    if (!matchingT) throw "tetromino incorrectly generated";

    // Store the current game state in memory
    this.gameIdtoActivePieceMap.set(gameId, {
      currentTetrominoShape: matchingT[0] as TetrominoShapes,
      currentTetrominoRow: startRow,
      currentTetrominoCol: startCol,
    });

    const updatedGrid = await this.insertTetrominoAndGetUpdatedGrid(
      gameId,
      newTetromino
    );
    return updatedGrid;
  }

  async softDrop(gameId: number): Promise<TetrisGrid | undefined> {
    const currentPieceState = this.gameIdtoActivePieceMap.get(gameId);
    if (!currentPieceState)
      throw `softDrop: no active piece found for ${gameId}`;

    const { currentTetrominoCol, currentTetrominoRow, currentTetrominoShape } =
      currentPieceState;
    const tetromino = TETROMINOES[currentTetrominoShape];

    if (!tetromino) {
      throw new Error(`Invalid tetromino shape: ${currentTetrominoShape}`);
    }

    const nextRow = currentTetrominoRow + 1;

    const canTetrominoMoveDown = await this.canTetrominoMoveDown(gameId);
    if (!canTetrominoMoveDown) {
      console.log("Tetromino cannot move down. Cannot drop piece.");
      return;
    }

    const updatePromises = [];

    // Clear out the cells from the current position
    for (let i = 0; i < tetromino.shape.length; i++) {
      for (let j = 0; j < tetromino.shape[0].length; j++) {
        if (tetromino.shape[i][j] === 1) {
          const clearQuery = `UPDATE tetris_grid 
                              SET occupied = false, 
                                  colour = null 
                              WHERE game_id = ? AND 
                                    row_index = ? AND
                                    col_index = ?`;

          const clearValues = [
            gameId,
            currentTetrominoRow + i,
            currentTetrominoCol + j,
          ];

          const clearPromise = new Promise<void>((resolve, reject) => {
            connection.query(clearQuery, clearValues, (error) => {
              if (error) {
                console.error("Error clearing tetris_grid:", error);
                reject(error);
                return;
              }
              resolve();
            });
          });

          updatePromises.push(clearPromise);
        }
      }
    }

    // Move the tetromino down
    for (let i = 0; i < tetromino.shape.length; i++) {
      for (let j = 0; j < tetromino.shape[0].length; j++) {
        if (tetromino.shape[i][j] === 1) {
          const updateQuery = `UPDATE tetris_grid 
                               SET occupied = true, 
                                   colour = ? 
                               WHERE game_id = ? AND 
                                     row_index = ? AND
                                     col_index = ?`;

          const updateValues = [
            tetromino.color,
            gameId,
            nextRow + i,
            currentTetrominoCol + j,
          ];

          const updatePromise = new Promise<void>((resolve, reject) => {
            connection.query(updateQuery, updateValues, (error) => {
              if (error) {
                console.error("Error updating tetris_grid:", error);
                reject(error);
                return;
              }
              resolve();
            });
          });

          updatePromises.push(updatePromise);
        }
      }
    }

    await Promise.all(updatePromises);

    currentPieceState.currentTetrominoRow = nextRow;
    this.gameIdtoActivePieceMap.set(gameId, currentPieceState);

    const updatedGrid = await this.getTetrisGrid(gameId);

    return updatedGrid;
  }

  async canTetrominoMoveDown(gameId: number): Promise<boolean> {
    const currentPieceState = this.gameIdtoActivePieceMap.get(gameId);
    if (!currentPieceState) {
      throw "gameId for checking piece move invalid";
    }

    const { currentTetrominoCol, currentTetrominoRow, currentTetrominoShape } =
      currentPieceState;
    const tetromino = TETROMINOES[currentTetrominoShape];

    const nextRow = currentTetrominoRow + 1;

    // Get bottom cells for each column
    const bottomCells = tetromino.shape[0]
      .map((_, colIndex) => {
        for (
          let rowIndex = tetromino.shape.length - 1;
          rowIndex >= 0;
          rowIndex--
        ) {
          if (tetromino.shape[rowIndex][colIndex] === 1) {
            return colIndex;
          }
        }
        return -1; // return -1 for columns that don't have any cells
      })
      .filter((index) => index !== -1); // filter out the -1s

    for (let col of bottomCells) {
      const cellRow = nextRow + tetromino.shape.length - 1;
      const cellCol = currentTetrominoCol + col;

      // Check if the piece is going out of the bottom bounds
      if (cellRow >= this.GRID_HEIGHT) {
        return false;
      }

      const occupiedQuery = `SELECT COUNT(*) as occupiedCount 
                             FROM tetris_grid 
                             WHERE game_id = ? AND 
                                   row_index = ? AND 
                                   col_index = ? AND 
                                   occupied = true`;

      const { occupiedCount } = await new Promise<any>((resolve, reject) => {
        connection.query(
          occupiedQuery,
          [gameId, cellRow, cellCol],
          (error, results) => {
            if (error) {
              reject(error);
              return;
            }
            resolve(results[0]);
          }
        );
      });

      if (occupiedCount > 0) {
        return false;
      }
    }

    return true;
  }

  isCurrentPieceInitalized(gameId: number): boolean {
    if (this.gameIdtoActivePieceMap.get(gameId)) return true;
    return false;
  }

  // Function to insert a tetromino into the Tetris grid and retrieve the updated grid
  protected async insertTetrominoAndGetUpdatedGrid(
    gameId: number,
    tetromino: Tetromino
  ): Promise<TetrisGrid> {
    const insertQuery = `INSERT INTO tetris_grid (game_id, row_index, col_index, occupied, colour) VALUES ?`;
    const values: Array<Array<any>> = [];

    const startRow = 0; // Top row of the grid
    const startCol = Math.floor(
      (this.GRID_WIDTH - tetromino.shape[0].length) / 2
    ); // Center column of the grid

    for (let row = 0; row < tetromino.shape.length; row++) {
      for (let col = 0; col < tetromino.shape[row].length; col++) {
        const cellValue = tetromino.shape[row][col];
        const rowIndex = startRow + row;
        const colIndex = startCol + col;
        const occupied = cellValue === 1;
        const colour = occupied ? tetromino.color : null;
        values.push([gameId, rowIndex, colIndex, occupied, colour]);
      }
    }

    return new Promise<TetrisGrid>((resolve, reject) => {
      connection.query(insertQuery, [values], async (insertError) => {
        if (insertError) {
          reject(insertError);
          return;
        }

        try {
          const updatedGrid = await this.getTetrisGrid(gameId);
          resolve(updatedGrid);
        } catch (retrieveError) {
          reject(retrieveError);
        }
      });
    });
  }

  // Function to create a random tetromino
  protected createRandomTetromino(): Tetromino {
    // Randomly select a tetromino
    const keys = Object.keys(TETROMINOES) as TetrominoShapes[];
    const randomKey = keys[Math.floor(Math.random() * keys.length)];
    return TETROMINOES[randomKey];
  }

  // Function to retrieve the Tetris grid based on game ID
  protected async getTetrisGrid(gameId: number): Promise<TetrisGrid> {
    const query = `SELECT row_index, col_index, occupied, colour FROM tetris_grid WHERE game_id = ?`;

    return new Promise<TetrisGrid>((resolve, reject) => {
      connection.query(query, [gameId], (error, results) => {
        if (error) {
          reject(error);
          return;
        }

        // Create an empty grid array with null values
        const grid: Array<Array<string | null>> = Array.from(
          { length: this.GRID_HEIGHT },
          () => Array.from({ length: this.GRID_WIDTH }, () => null)
        );

        // Fill the grid with the retrieved data
        for (const row of results) {
          const { row_index, col_index, occupied, colour } = row;
          grid[row_index][col_index] = occupied ? colour : null;
        }

        resolve(grid);
      });
    });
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

      const createTetrisGridTable = new Promise<void>((resolve, reject) => {
        const createTetrisGridTableQuery = `CREATE TABLE IF NOT EXISTS tetris_grid (
              grid_id INT PRIMARY KEY AUTO_INCREMENT,
              game_id INT,
              row_index INT,
              col_index INT,
              occupied BOOLEAN,
              colour ENUM('Cyan', 'Blue', 'Orange', 'Yellow', 'Green', 'Purple', 'Red'),
              FOREIGN KEY (game_id) REFERENCES tetris_game(game_id)
            )`;

        connection.query(createTetrisGridTableQuery, (error) => {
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

      await Promise.all([
        createTetrisGameTable,
        createTetrisGridTable,
        createScoresTable,
      ]);
    } catch (error) {
      console.error("Error creating tables:", error);
    }
  }
}
