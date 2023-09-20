import { ResultSetHeader } from "mysql2";
import { connection } from "../../../database/database";
import {
  WheresVitoshiRecord,
  WheresVitoshiGuessReq,
  CompletedWheresVitoshiRecord,
  GameScore,
  Start_Time,
  ImgNum,
} from "../../../types/wheresVitoshi";
import { Img } from "./wvImage";

class wheresVitoshiClass {
  constructor() {
    const createWheresVitoshiTablePromise = new Promise<void>(function (
      resolve,
      reject
    ) {
      const createWheresVitoshiTableQuery = `CREATE TABLE IF NOT EXISTS wheres_vitoshi (
              wheres_vitoshi_game_id INT AUTO_INCREMENT PRIMARY KEY, 
              user_address VARCHAR(255) NOT NULL, 
              contestant INT NOT NULL,
              img_num INT NOT NULL,
              is_wheres_vitoshi_running BOOLEAN NOT NULL, 
              guesses INT NOT NULL,
              start_time BIGINT NOT NULL,
              end_time BIGINT,
              play_time BIGINT
            )`;

      connection.query(
        createWheresVitoshiTableQuery,
        async function (err, result) {
          if (err) {
            console.error(err, "error creating wheres_vitoshi table");
            reject(err);
          } else if (result) {
            resolve();
          }
        }
      );
    });

    const createWheresVitoshiGuessesTablePromise = new Promise<void>(function (
      resolve,
      reject
    ) {
      const createWheresVitoshiGuessesTableQuery = `
        CREATE TABLE IF NOT EXISTS 
          wheres_vitoshi_guesses (
        wheres_vitoshi_guess_id
          INT AUTO_INCREMENT PRIMARY KEY,
          placed_x INT NOT NULL,
                    placed_y INT NOT NULL,
                    dist INT NOT NULL,
                    wheres_vitoshi_game_id INT NOT NULL,
                    FOREIGN KEY (wheres_vitoshi_game_id) REFERENCES wheres_vitoshi (wheres_vitoshi_game_id)
                    )`;
      connection.query(
        createWheresVitoshiGuessesTableQuery,
        function (err, result) {
          if (err) {
            console.error(err, "error creating wheres_vitoshi_table table");
            reject(err);
          }
          if (result) {
            resolve();
          }
        }
      );
    });

    createWheresVitoshiTablePromise
      .then(() => {
        createWheresVitoshiGuessesTablePromise
          .then(() => {
            console.log(
              "created wheresVitoshi tables and class. This message should only appear once"
            );
          })
          .catch((err) => {
            console.error("error creating wheresVitoshi table/class:-2", err);
            throw err;
          });
      })
      .catch((err) => {
        console.error("error creating wheresVitoshi table/class:-1", err);
        throw err;
      });
  }

  createGameAndGetGameId(
    userAddress: string,
    contestant: number
  ): Promise<{ createdGameId: number; img_num: number }> {
    const img_num = Img.getRandomImg();
    const wheresVitoshiRecord: WheresVitoshiRecord = {
      user_address: userAddress,
      contestant: contestant,
      img_num,
      is_wheres_vitoshi_running: true,
      guesses: 0,
      start_time: Date.now(),
    };

    return new Promise((resolve, reject) => {
      connection.query(
        "INSERT INTO wheres_vitoshi SET ?",
        wheresVitoshiRecord,
        (error, resultsUntyped) => {
          const results = resultsUntyped as ResultSetHeader;
          if (error) {
            reject(error);
          } else {
            resolve({ createdGameId: results.insertId, img_num });
          }
        }
      );
    });
  }

  async guess(
    guess: WheresVitoshiGuessReq
  ): Promise<
    | { isVitoshiFound: boolean; playTime: number | undefined }
    | "game already played or not found"
  > {
    const isGameRunning = await this.getIsGameRunning(
      guess.userAddress,
      guess.gameId
    );
    if (!isGameRunning) return "game already played or not found";

    const distance = await this.getDistanceFromAnswer(guess);
    // Add the guess record to the wheres_vitoshi_guesses table
    await this.addGuessRecord(guess, distance);

    // Check if the guess was correct
    const isVitoshiFound = await this.getIsVitoshiFound(distance);

    const playTime = await this.updateGameRecord(isVitoshiFound, guess.gameId);

    return { isVitoshiFound, playTime };
  }

  async getAllCompletedGames() {
    const getAllCompletedGamesPromise = new Promise<
      CompletedWheresVitoshiRecord[]
    >(function (resolve, reject) {
      const getDidPass = `
    SELECT
      user_address, contestant,play_time, guesses
    FROM
      wheres_vitoshi
    WHERE
      play_time IS NOT NULL
    ORDER BY
     play_time ASC, guesses ASC
      `;

      connection.query(getDidPass, function (err, result) {
        if (err) {
          reject(err);
        } else {
          const resultsTyped = result as CompletedWheresVitoshiRecord[];
          resolve(resultsTyped);
        }
      });
    });
    return getAllCompletedGamesPromise;
  }

  async getCompletedGamesByUserAddress(userAddress: string) {
    const getCompletedGamesPromise = new Promise<
      CompletedWheresVitoshiRecord[]
    >(function (resolve, reject) {
      const getCompletedGamesQuery = `
        SELECT
          user_address, contestant, play_time, guesses
        FROM
          wheres_vitoshi
        WHERE
          play_time IS NOT NULL
          AND user_address = ?
          ORDER BY
          play_time ASC, guesses ASC
      `;

      connection.query(
        getCompletedGamesQuery,
        [userAddress],
        function (err, result) {
          if (err) {
            reject(err);
          } else {
            const resultsTyped = result as CompletedWheresVitoshiRecord[];
            resolve(resultsTyped);
          }
        }
      );
    });

    return getCompletedGamesPromise;
  }

  async abandonGame(userAddress: string, gameId: number): Promise<void> {
    const isGameRunning = this.getIsGameRunning(userAddress, gameId);
    if (!isGameRunning) return;

    const updateQuery = `
    UPDATE
      wheres_vitoshi
    SET
      is_wheres_vitoshi_running = false, guesses = 999
    WHERE
    wheres_vitoshi_game_id = ? AND
      user_address = ?`;

    await new Promise<void>((resolve, reject) => {
      connection.query(
        updateQuery,
        [gameId, userAddress],
        (error, _results, _fields) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        }
      );
    });
  }

  async getGameId(
    userAddress: string,
    contestant: number
  ): Promise<number | undefined> {
    return new Promise<number | undefined>((resolve, reject) => {
      connection.query(
        "SELECT wheres_vitoshi_game_id FROM wheres_vitoshi WHERE user_address = ? AND contestant = ?",
        [userAddress, contestant],
        (error, results) => {
          if (error) {
            reject(error);
          } else if (!results || (Array.isArray(results) && !results.length)) {
            resolve(undefined);
          } else {
            const result_Typed = results as [
              { wheres_vitoshi_game_id: number }
            ];
            resolve(result_Typed[0].wheres_vitoshi_game_id);
          }
        }
      );
    });
  }

  protected async getIsGameRunning(userAddress: string, gameId: number) {
    const getIsGameRunningPromise = new Promise<boolean>(function (
      resolve,
      reject
    ) {
      const isGameRunningRunningQuery = `
    SELECT
      is_wheres_vitoshi_running 
    FROM
      wheres_vitoshi
    WHERE
      user_address = ? AND wheres_vitoshi_game_id = ?
      `;

      connection.query(
        isGameRunningRunningQuery,
        [userAddress, gameId],
        function (err, result) {
          if (err) reject(err);
          else {
            const result_Typed = result as [
              { is_wheres_vitoshi_running: boolean }
            ];
            resolve(result_Typed[0].is_wheres_vitoshi_running);
          }
        }
      );
    });
    return getIsGameRunningPromise;
  }

  getGamesByContestant = async (_contestant: number) => {
    const getGamesByUserPromise = new Promise<GameScore | []>(function (
      resolve,
      reject
    ) {
      const getWheresVitoshiGamesQuery = `
    SELECT
      guesses,play_time
    FROM
      wheres_vitoshi
    WHERE 
      contestant = ?
      `;

      connection.query(
        getWheresVitoshiGamesQuery,
        [_contestant],
        function (err, result) {
          if (err) {
            err.message = "getGamesByUserPromise-error";
            reject(err);
          } else {
            if (result) {
              const resultsTyped = result as GameScore;
              resolve(resultsTyped);
            }
          }
        }
      );
    });
    const gamesByUser = await getGamesByUserPromise;
    if (gamesByUser.length) return gamesByUser[0];
    return;
  };

  protected async updateGameRecord(
    isVitoshiFound: boolean,
    gameId: number
  ): Promise<number | undefined> {
    try {
      const start_time = await this.getStartTime(gameId);

      const end_time = isVitoshiFound ? Date.now() : undefined;
      const play_time = end_time ? end_time - start_time : undefined;

      const updateQuery = `
        UPDATE wheres_vitoshi
        SET
          is_wheres_vitoshi_running = ?,
          end_time = ?,
          play_time = ?,
          guesses = guesses + 1
        WHERE wheres_vitoshi_game_id = ?;
      `;

      const values = [!isVitoshiFound, end_time, play_time, gameId];

      return new Promise((resolve, reject) => {
        connection.query(updateQuery, values, function (err, results) {
          if (err) {
            reject(err);
          } else {
            resolve(play_time);
          }
        });
      });
    } catch (error) {
      console.error(`Error updating wheres_vitoshi table: ${error}`);
      throw error;
    }
  }

  protected async getStartTime(gameId: number) {
    const getStartTimePromise = new Promise<number>(function (resolve, reject) {
      const getStartTimeQuery =
        "SELECT start_time FROM wheres_vitoshi WHERE wheres_vitoshi_game_id = ?";

      connection.query(getStartTimeQuery, [gameId], function (error, results) {
        if (error) reject(error);
        if (results) {
          const resultsTyped = results as Start_Time;
          resolve(resultsTyped[0].start_time);
        }
      });
    });

    const start_time = await getStartTimePromise;
    return start_time;
  }

  protected async addGuessRecord(
    { guess, gameId }: WheresVitoshiGuessReq,
    distance: number
  ) {
    const query = `INSERT INTO wheres_vitoshi_guesses (placed_x, placed_y, dist, wheres_vitoshi_game_id)
                   VALUES (?, ?, ?, ?)`;

    await new Promise<void>((resolve, reject) => {
      connection.query(
        query,
        [guess.placedX, guess.placedY, distance, gameId],
        (err, result) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        }
      );
    });
  }

  protected async getIsVitoshiFound(distance: number) {
    if (distance <= 30) {
      //CORRECT
      return true;
    } else {
      // Incorrect
      return false;
    }
  }
  protected async getDistanceFromAnswer({
    gameId,
    guess,
  }: WheresVitoshiGuessReq) {
    const imgNum = await this.getImgForGame(gameId);

    const correctX = Img.getImgCoords(imgNum)[0];
    const correctY = Img.getImgCoords(imgNum)[1];

    const CorrectYScaled = correctY * guess.Hratio;
    const CorrectXScaled = correctX * guess.Wratio;

    const dist = Math.sqrt(
      (guess.placedX - CorrectXScaled) ** 2 +
        (guess.placedY - CorrectYScaled) ** 2
    );

    return dist;
  }
  protected getImgForGame(gameId: number): Promise<number> {
    const sql = `
    SELECT
      img_num
    FROM
      wheres_vitoshi
    WHERE
      wheres_vitoshi_game_id = ?`;
    const values = [gameId];
    return new Promise((resolve, reject) => {
      connection.query(sql, values, (error, results) => {
        if (error) {
          reject(error);
        }
        // console.log(results, "getImgNumByUserAndGame");
        if (results && Array.isArray(results) && results.length === 0) {
          reject(new Error("Record not found"));
          return;
        }
        const resultsTyped = results as ImgNum;
        resolve(resultsTyped[0].img_num);
      });
    });
  }
}

export const wheresVitoshi = new wheresVitoshiClass();
