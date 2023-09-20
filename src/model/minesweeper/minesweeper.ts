import { env_Vars } from "../../config/config";
import { connection } from "../../database/database";
import {
  Board,
  CompletedMinesweeperRecord,
  Coords,
  ExtendedData,
  FlagZoneArgs,
  MinesweeperGameData,
  Score,
} from "../../types/minesweeper";

export class Minesweeper {
  protected readonly ROWS = 16; // Number of rows
  protected readonly COLUMNS = 16; // Number of columns
  protected readonly NUMBER_OF_MINES = 3; // Number of mines

  protected readonly MINESWEEPER_GAME_TIME_SECONDS =
    env_Vars.Game.MINESWEEPER_GAMETIME_SECONDS;

  protected readonly minesweeperTotalGameTimerMap = new Map<
    string,
    NodeJS.Timeout
  >();

  protected neighbors = [
    { dx: 0, dy: -1 }, // N
    { dx: 1, dy: -1 }, // NE
    { dx: -1, dy: -1 }, // NW
    { dx: 0, dy: 1 }, // S
    { dx: 1, dy: 1 }, // SE
    { dx: -1, dy: 1 }, // SW
    { dx: -1, dy: 0 }, // W
    { dx: 1, dy: 0 }, // E
  ] as const;

  constructor() {
    const sql = `
              CREATE TABLE IF NOT EXISTS minesweeper (
                id INT(11) PRIMARY KEY AUTO_INCREMENT,
                is_minesweeper_running BOOLEAN NOT NULL DEFAULT TRUE,
                user_address VARCHAR(255) COLLATE utf8mb4_general_ci NOT NULL,
                contestant INT(11) NOT NULL,
                score INT(11),
                time_when_created BIGINT(20),
                full_board VARCHAR(4000) COLLATE utf8mb4_general_ci NOT NULL,
                player_board VARCHAR(4000) COLLATE utf8mb4_general_ci NOT NULL,
                play_time BIGINT(20),
                UNIQUE(contestant)
              )
            `;

    const createMinesweeperTablePromise = new Promise<void>(
      (resolve, reject) => {
        connection.query(sql, (err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      }
    );

    createMinesweeperTablePromise
      .then(() =>
        console.log(
          "constructed minesweeper. This message should only appear once"
        )
      )
      .catch((err) => {
        console.error("Error creating minesweeper table:", err);
        throw err;
      });
  }

  async getScoreForContestant(contestant: number): Promise<Score | undefined> {
    try {
      // Ensure the tables exist

      return new Promise<Score | undefined>((resolve, reject) => {
        const query =
          "SELECT score, play_time FROM minesweeper WHERE contestant = ?";
        const values = [contestant];

        // Execute the query using the database connection
        connection.query(query, values, (error, results) => {
          if (error) {
            console.error("Error retrieving Minesweeper game score:", error);
            reject(error);
            return;
          }

          if (results && Array.isArray(results) && results.length > 0) {
            const resultsTyped = results as Score[];
            const { score, play_time } = resultsTyped[0];
            resolve({ score, play_time });
          } else {
            resolve(undefined);
          }
        });
      });
    } catch (error) {
      console.error("Error getting Minesweeper game score:", error);
      throw error;
    }
  }

  getAllScoresFunc = async () => {
    const getMinesweeperGameScorePromise = new Promise<
      CompletedMinesweeperRecord[]
    >(function (resolve, reject) {
      const getAllScoresQuery = `
          SELECT 
            score, play_time, user_address, contestant
          FROM
            minesweeper
          WHERE
            play_time IS NOT NULL
          ORDER BY
            score DESC, play_time ASC`;

      connection.query(getAllScoresQuery, function (err, result) {
        if (err) {
          console.error(err, "getSliderScore err");
          reject(err);
        } else {
          const result_Typed = result as CompletedMinesweeperRecord[];
          resolve(result_Typed);
        }
      });
    });

    const sliderGameScore = await getMinesweeperGameScorePromise;
    return sliderGameScore;
  };

  getUserScoresFunc = async (userAddress: string) => {
    const getUserSliderScoresPromise = new Promise<
      CompletedMinesweeperRecord[]
    >(function (resolve, reject) {
      const getUserScoresQuery = `
          SELECT 
            score, play_time, user_address, contestant
          FROM
            minesweeper
          WHERE
            play_time IS NOT NULL
          AND
            user_address = ?
          ORDER BY
            score DESC, play_time ASC
            `;

      connection.query(
        getUserScoresQuery,
        [userAddress],
        function (err, result) {
          if (err) {
            console.error(err, "getUserSliderScores err");
            reject(err);
          } else {
            const resultsTyped = result as CompletedMinesweeperRecord[];
            resolve(resultsTyped);
          }
        }
      );
    });

    const userSliderScores = await getUserSliderScoresPromise;
    return userSliderScores;
  };

  startGame = async (contestant: number, address: string) => {
    try {
      // Generate the full board and player board
      const fullBoard = this.generateBoard();
      const playerBoard = this.getEmptyBoard();
      const timeWhenCreated = new Date().getTime();

      // Insert the game data into the database
      const insertQuery = `
        INSERT INTO minesweeper (contestant, user_address, time_when_created, full_board, player_board)
        VALUES (?, ?, ?, ?, ?)
      `;
      const insertValues = [
        contestant,
        address,
        timeWhenCreated,
        JSON.stringify(fullBoard),
        JSON.stringify(playerBoard),
      ];

      this.setUserTimeOutTimers(address, contestant);

      return new Promise<void>((resolve, reject) => {
        connection.query(insertQuery, insertValues, (error) => {
          if (error) {
            console.error("Error starting game:", error);
            reject(error);
          } else {
            resolve();
          }
        });
      });
    } catch (error) {
      console.error("Error starting game:", error);
      throw error;
    }
  };

  async flagZone(
    flag: FlagZoneArgs,
    contestant: number,
    userAddress: string
  ): Promise<
    | Board
    | { playerBoard: Board; win: true; score: number; play_time: number }
    | "Game already ended"
    | "Game not started"
    | "Already pressed"
  > {
    try {
      const { remove, x, y } = flag;

      // Query the database to check game status
      const selectQuery = `SELECT score,player_board,full_board,time_when_created FROM minesweeper WHERE user_address = ? AND contestant = ?`;
      const selectValues = [userAddress, contestant];
      const fetchResult = await this.queryDatabase<ExtendedData>(
        selectQuery,
        selectValues
      );

      if (!fetchResult) return "Game not started";

      const gameData = fetchResult[0];
      if (gameData.score !== null) return "Game already ended";

      // Deserialize full board and player boardthis.ROWS *
      const fullBoard: Board = JSON.parse(gameData.full_board);
      const playerBoard: Board = JSON.parse(gameData.player_board);

      const alreadyPressed = this.hasCoordinateBeenPressed(
        { x, y },
        playerBoard
      );
      if (alreadyPressed) return "Already pressed";

      if (remove) {
        // Remove flag
        if (playerBoard[y][x] === -2) {
          playerBoard[y][x] = 0;
        }
      } else {
        // Add flag
        if (playerBoard[y][x] === 0) {
          playerBoard[y][x] = -2;
        }
      }

      // Check for win conditions
      let correctFlags = 0;
      let nonMineZones = 0;

      for (let i = 0; i < this.ROWS; i++) {
        for (let j = 0; j < this.COLUMNS; j++) {
          if (playerBoard[i][j] === -2 && fullBoard[i][j] === 9) {
            correctFlags++;
          }
          if (fullBoard[i][j] !== 9 && playerBoard[i][j] !== 0) {
            nonMineZones++;
          }
        }
      }

      if (
        correctFlags === this.NUMBER_OF_MINES &&
        nonMineZones === this.ROWS * this.COLUMNS - this.NUMBER_OF_MINES
      ) {
        const interactedZones = correctFlags + nonMineZones;

        const score = this.calculateScore(correctFlags, interactedZones); // calculate score before checking game outcome
        const play_time = Date.now() - gameData.time_when_created;

        // Win condition: all flags are placed correctly and all non-mine zones are opened
        const winQuery = `UPDATE minesweeper SET score = ?, is_minesweeper_running = false, play_time = ? WHERE user_address = ? AND contestant = ?`;
        const winValues = [score, play_time, userAddress, contestant];
        await this.queryDatabase(winQuery, winValues);
        this.clearTimers(userAddress, contestant);
        return { playerBoard, win: true, score, play_time };
      }

      // Update player board in the database
      const serializedPlayerBoard = JSON.stringify(playerBoard);
      const updateQuery = `UPDATE minesweeper SET player_board = ? WHERE user_address = ? AND contestant = ?`;
      const updateValues = [serializedPlayerBoard, userAddress, contestant];
      await this.queryDatabase(updateQuery, updateValues);

      return playerBoard;
    } catch (error) {
      console.error("Error in flagZone:", error);
      throw error;
    }
  }

  async clickZone(
    contestant: number,
    userAddress: string,
    coords: Coords
  ): Promise<
    | Board
    | { playerBoard: Board; win: true; score: number; play_time: number }
    | { playerBoard: Board; lose: true; score: number; play_time: number }
    | "Game already ended"
    | "Game not started"
    | "Already pressed"
  > {
    const selectQuery = `SELECT score,player_board,full_board,time_when_created FROM minesweeper WHERE user_address = ? AND contestant = ?`;
    const selectValues = [userAddress, contestant];
    const fetchResult = await this.queryDatabase<ExtendedData>(
      selectQuery,
      selectValues
    );

    const { x, y } = coords;

    if (!fetchResult) return "Game not started";
    // if they have started playing

    if (fetchResult[0].score !== null) return "Game already ended";
    // but haven't completed the game

    const unserializedFullBoard = JSON.parse(fetchResult[0].full_board);
    const unserializedPlayerBoard = JSON.parse(fetchResult[0].player_board);

    let playerBoard: Board = unserializedPlayerBoard;
    const fullBoard: Board = unserializedFullBoard;

    const alreadyPressed = this.hasCoordinateBeenPressed({ x, y }, playerBoard);
    if (alreadyPressed) return "Already pressed";

    playerBoard = this.openZone(y, x, fullBoard, playerBoard);

    // Update player_board in database after each click
    const updateQuery = `UPDATE minesweeper SET player_board = ? WHERE user_address = ? AND contestant = ?`;
    const updateValues = [JSON.stringify(playerBoard), userAddress, contestant];
    await this.queryDatabase(updateQuery, updateValues);

    let remainingZones = 0;
    let interactedZones = 0;
    let correctFlags = 0;

    for (let i = 0; i < this.ROWS; i++) {
      for (let j = 0; j < this.COLUMNS; j++) {
        if (playerBoard[i][j] !== 0 && playerBoard[i][j] !== -2) {
          interactedZones++;
        }

        if (playerBoard[i][j] === 0 || playerBoard[i][j] === -2) {
          remainingZones++;
        }

        if (playerBoard[i][j] === -2 && fullBoard[i][j] === 9) {
          correctFlags++;
        }
      }
    }

    const play_time = Date.now() - fetchResult[0].time_when_created;
    const score = this.calculateScore(correctFlags, interactedZones); // calculate score before checking game outcome

    if (
      correctFlags === this.NUMBER_OF_MINES &&
      remainingZones === this.NUMBER_OF_MINES
    ) {
      const winQuery = `UPDATE minesweeper SET score = ?, play_time = ?, is_minesweeper_running = false WHERE user_address = ? AND contestant = ?`;
      const winValues = [score, play_time, userAddress, contestant];
      await this.queryDatabase(winQuery, winValues);

      this.clearTimers(userAddress, contestant);

      return { playerBoard, win: true, score, play_time }; // return score with win state
    } else if (fullBoard[y][x] === 9) {
      // we have a loser
      for (let i = 0; i < this.ROWS; i++) {
        // get all bomb locations
        for (let j = 0; j < this.COLUMNS; j++) {
          if (fullBoard[i][j] === 9) {
            playerBoard[i][j] = fullBoard[i][j];
          }
        }
      }

      const loseQuery = `UPDATE minesweeper SET score = ?, play_time = ?, is_minesweeper_running = false WHERE user_address = ? AND contestant = ?`;
      const loseValues = [score, play_time, userAddress, contestant];
      await this.queryDatabase(loseQuery, loseValues);
      playerBoard[y][x] = 10; // zone = ten means player clicked on bomb

      this.clearTimers(userAddress, contestant);

      return { playerBoard, lose: true, score, play_time }; // return score with loss state
    }

    return playerBoard;
  }

  protected openZone(
    y: number,
    x: number,
    fullBoard: number[][],
    playerBoard: number[][]
  ): Board {
    if (fullBoard[y][x] > 0 && fullBoard[y][x] < 9) {
      // has a number
      playerBoard[y][x] = fullBoard[y][x];
    } else if (fullBoard[y][x] === 0) {
      // empty
      fullBoard[y][x] = -1;
      playerBoard[y][x] = -1;

      for (let i = 0; i < this.neighbors.length; i++) {
        const newY = y + this.neighbors[i].dy;
        const newX = x + this.neighbors[i].dx;

        if (
          newY >= 0 &&
          newY < 16 && // y within bounds
          newX >= 0 &&
          newX < 16 // x within bounds
        ) {
          this.openZone(newY, newX, fullBoard, playerBoard);
        }
      }
    }
    return playerBoard;
  }

  protected queryDatabase<T>(query: string, values: any[]): Promise<T[]> {
    return new Promise((resolve, reject) => {
      connection.query(query, values, (error, results) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(results as T[]);
      });
    });
  }

  protected generateBoard(): number[][] {
    const board: number[][] = [];

    const mines = this.NUMBER_OF_MINES;

    // Initialize the board with empty cells (0)
    for (let i = 0; i < this.ROWS; i++) {
      const row: number[] = [];
      for (let j = 0; j < this.COLUMNS; j++) {
        row.push(0);
      }
      board.push(row);
    }

    // Place mines randomly on the board
    let minesPlaced = 0;
    while (minesPlaced < mines) {
      const randomRow = Math.floor(Math.random() * this.ROWS);
      const randomColumn = Math.floor(Math.random() * this.COLUMNS);

      if (board[randomRow][randomColumn] !== 9) {
        board[randomRow][randomColumn] = 9;
        minesPlaced++;
      }
    }

    // Calculate the number of adjacent mines for each cell
    for (let i = 0; i < this.ROWS; i++) {
      for (let j = 0; j < this.COLUMNS; j++) {
        if (board[i][j] === 9) continue; // Skip if the cell is a mine

        let adjacentMines = 0;

        // Check the surrounding cells
        for (let x = -1; x <= 1; x++) {
          for (let y = -1; y <= 1; y++) {
            const neighborRow = i + x;
            const neighborColumn = j + y;

            // Skip if the neighbor is outside the board boundaries
            if (
              neighborRow < 0 ||
              neighborRow >= this.ROWS ||
              neighborColumn < 0 ||
              neighborColumn >= this.COLUMNS
            ) {
              continue;
            }

            if (board[neighborRow][neighborColumn] === 9) {
              adjacentMines++;
            }
          }
        }

        // Set the number of adjacent mines for the cell
        board[i][j] = adjacentMines;
      }
    }

    return board;
  }

  protected getEmptyBoard(): number[][] {
    const board: number[][] = [];

    // Initialize the board with empty cells (0)
    for (let i = 0; i < this.ROWS; i++) {
      const row: number[] = [];
      for (let j = 0; j < this.COLUMNS; j++) {
        row.push(0);
      }
      board.push(row);
    }

    return board;
  }

  protected calculateScore(
    correctFlags: number,
    interactedZones: number
  ): number {
    // Implement your scoring logic here
    return correctFlags * 10 + interactedZones * 1; // This is just a dummy scoring logic.
  }

  protected hasCoordinateBeenPressed(
    coords: Coords,
    playerBoard: Board
  ): boolean {
    try {
      const { x, y } = coords;

      // Check if the coordinates have been pressed
      if (playerBoard[y][x] === 0) {
        return false; // coordinate hasn't been pressed
      } else {
        return true; // coordinate has been pressed
      }
    } catch (error) {
      console.error("Error in hasCoordinateBeenPressed:", error);
      throw error;
    }
  }

  abandonIfRunning = async (
    _userAddress: string,
    _contestant: number
  ): Promise<"not running" | { abandoned: true }> => {
    const isGameRunning = await this.isGameRunning(_contestant, _userAddress);

    if (!isGameRunning) return "not running";

    await this.abandon(_userAddress, _contestant);

    return { abandoned: true };
  };

  protected abandon = async (
    _userAddress: string,
    _contestant: number
  ): Promise<true> => {
    try {
      const abandonGamePromise = new Promise(function (resolve, reject) {
        const abandoneGameQuery = `
          UPDATE
            minesweeper
          SET 
            is_minesweeper_running = 0, play_time = NULL, score = NULL
          WHERE
            user_address = ? AND contestant=?
          `;

        connection.query(
          abandoneGameQuery,
          [_userAddress, _contestant],
          function (error, results, fields) {
            if (error) reject(error);
            resolve(results);
          }
        );
      });

      await abandonGamePromise;
      this.clearTimers(_userAddress, _contestant);
      return true;
    } catch (e) {
      console.error("error abandoning game:", e);
      throw e;
    }
  };

  async isGameRunning(contestant: number, address: string): Promise<boolean> {
    const selectQuery = `SELECT is_minesweeper_running FROM minesweeper WHERE user_address = ? AND contestant = ?`;
    const selectValues = [address, contestant];
    const fetchResult = await this.queryDatabase<{
      is_minesweeper_running: boolean;
    }>(selectQuery, selectValues);

    if (fetchResult.length > 0) {
      return fetchResult[0].is_minesweeper_running;
    } else {
      return false; // default to false if no game was found
    }
  }

  protected getUserTimers = (_userAddress: string, _contestant: number) => {
    const userClickIdentifier = `${_userAddress}-${_contestant}`;

    const minesweeperTimer =
      this.minesweeperTotalGameTimerMap.get(userClickIdentifier);

    return minesweeperTimer;
  };

  protected setUserTimeOutTimers = async (
    _userAddress: string,
    _contestant: number
  ) => {
    const totalTetrisTimer = setTimeout(() => {
      this.abandon(_userAddress, _contestant);
    }, this.MINESWEEPER_GAME_TIME_SECONDS);

    const userClickIdentifier = `${_userAddress}-${_contestant}`;

    this.minesweeperTotalGameTimerMap.set(
      userClickIdentifier,
      totalTetrisTimer
    );
  };

  protected clearTimers = (_userAddress: string, _contestant: number) => {
    const userClickIdentifier = `${_userAddress}-${_contestant}`;

    const minesweeperTimer = this.getUserTimers(_userAddress, _contestant);

    clearTimeout(minesweeperTimer);

    this.minesweeperTotalGameTimerMap.delete(userClickIdentifier);
  };
}
