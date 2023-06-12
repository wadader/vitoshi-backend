import { connection } from "../../database/database";
import { Word, WordleRecord } from "../../types/wordle";

class wordleClass {
  constructor() {
    console.log("constructing wordle class. This message will appear once");
  }

  async createTable() {
    await this.getCreateTablePromise();
  }
  createWordleAndGetWordleId(
    userAddress: string,
    word: string,
    contestant: number
  ): Promise<{ createdWordleId: number }> {
    const wordleRecord: WordleRecord = {
      word,
      contestant,
      user_address: userAddress,
      is_wordle_running: true,
      has_user_won: false,
      attempts: 0,
      start_time: Date.now(),
    };

    return new Promise((resolve, reject) => {
      connection.query(
        "INSERT INTO wordles SET ?",
        wordleRecord,
        (error, results) => {
          if (error) {
            reject(error);
          } else {
            resolve({ createdWordleId: results.insertId });
          }
        }
      );
    });
  }
  createResultObj = (value: any, checked: any, correct: any) => {
    return {
      value,
      checked,
      correct,
    };
  };
  async checkIfUserWon(user_word: Word[], wordleId: number): Promise<any> {
    try {
      const isWordleRunning = this.getIsWordleRunningByWordleId(wordleId);
      if (!isWordleRunning) return { game_over: true };
      const getWordFromWordIdQuery =
        "SELECT word FROM wordles WHERE wordle_id = ?";
      let res = await new Promise<void>((resolve: any, reject: any) => {
        connection.query(
          getWordFromWordIdQuery,
          [wordleId],
          function (error, results) {
            if (error) {
              reject(error);
            }
            if (results) {
              // console.log(results[0].word,'dasd')
              let createResultObj = (
                value: any,
                checked: any,
                correct: any,
                is_in_word: any
              ) => {
                return {
                  value,
                  checked,
                  correct,
                  is_in_word,
                };
              };

              let correct = true;
              let resArr: any = [];
              let wordArrSplit = String(results[0].word).split("");
              let wordInDb = String(results[0].word);
              for (let index = 0; index < user_word.length; index++) {
                const element = user_word[index].value;
                // console.log(
                //   element !== wordArrSplit[index],
                //   element,
                //   wordArrSplit[index],
                //   wordInDb.includes(String(element).toUpperCase())
                // );
                if (element !== wordArrSplit[index]) {
                  if (wordInDb.includes(String(element).toUpperCase())) {
                    resArr.push(
                      createResultObj(user_word[index].value, true, false, true)
                    );
                  } else {
                    resArr.push(
                      createResultObj(user_word[index].value, true, false, null)
                    );
                  }
                  correct = false;
                } else if (
                  index == 4 &&
                  element == wordArrSplit[index] &&
                  correct
                ) {
                  resArr.push(
                    createResultObj(user_word[index].value, true, true, true)
                  );
                  resolve({ user_won: correct, responseArr: resArr });
                } else {
                  resArr.push(
                    createResultObj(user_word[index].value, true, true, true)
                  );
                }
              }
              resolve({ user_won: correct, responseArr: resArr });
            }
          }
        );
      });
      return res;
    } catch (error) {
      console.error(`Error updating wordles table: ${error}`);
      throw error;
    }
  }
  async checkIfGameOve(wordleId: number): Promise<any> {
    const getWordFromWordIdQuery =
      "SELECT word FROM wordles WHERE wordle_id = ?";
  }
  async updateWordleRecord(
    wordleId: number,
    has_user_won: boolean
  ): Promise<any> {
    try {
      const start_time = await this.getStartTime(wordleId);
      const end_time = has_user_won ? Date.now() : undefined;
      const play_time = end_time ? end_time - start_time : undefined;
      const updateQuery = `
      UPDATE
        wordles
      SET
        is_wordle_running = ?, 
        attempts = attempts + 1, 
        has_user_won = ?, 
        end_time = ?, 
        play_time = ?
      WHERE
      wordle_id = ?`;

      return new Promise<any>((resolve, reject) => {
        connection.query(
          updateQuery,
          [has_user_won, has_user_won, end_time, play_time, wordleId],
          (error, _results, _fields) => {
            if (error) {
              reject({ status: false });
            } else {
              resolve({ status: true });
            }
          }
        );
      });
    } catch (error) {
      console.error(`Error updating wordles table: ${error}`);
      throw error;
    }
  }
  async getAllCompletedWordles() {
    const getAllCompletedWordlesPromise = new Promise<
      {
        user_address: string;
        play_time: bigint;
        attempts: number;
      }[]
    >(function (resolve, reject) {
      const getDidPass = `
    SELECT
      user_address,play_time, attempts
    FROM
      wordles
    WHERE
      play_time IS NOT NULL
    ORDER BY
      play_time ASC;
      `;

      connection.query(getDidPass, function (err, result) {
        if (err) {
          reject(err);
        } else resolve(result);
      });
    });
    return getAllCompletedWordlesPromise;
  }
  async abandonWordle(wordleId: number): Promise<any> {
    const isWordleRunning = this.getIsWordleRunningByWordleId(wordleId);
    if (!isWordleRunning) return;

    const updateQuery = `
    UPDATE
      wordles
    SET
      is_wordle_running = false, attempts = 1000
    WHERE
    wordle_id = ?`;

    return new Promise<any>((resolve, reject) => {
      connection.query(updateQuery, [wordleId], (error, _results, _fields) => {
        if (error) {
          reject({ status: false });
        } else {
          resolve({ status: true });
        }
      });
    });
  }
  protected async getIsWordleRunningPromise(wordleId: number) {
    const getIsWordleRunningPromise = new Promise<boolean>(function (
      resolve,
      reject
    ) {
      const isWordleRunningRunningQuery = `
    SELECT
      is_wordle_running 
    FROM
      wordles
    WHERE
      wordle_id = ?
      `;

      connection.query(
        isWordleRunningRunningQuery,
        [wordleId],
        function (err, result) {
          if (err) {
            reject(err);
          } else resolve(result[0].is_wordle_running);
        }
      );
    });
    return getIsWordleRunningPromise;
  }
  getGamesByContestant = async function (_contestant: number) {
    const getGamesByUserPromise = new Promise<[{ attempts: number }] | []>(
      function (resolve, reject) {
        const getWordleGamesQuery = `
    SELECT
      attempts
    FROM
      wordles
    WHERE 
      contestant = ?
      `;

        connection.query(
          getWordleGamesQuery,
          [_contestant],
          function (err, result) {
            if (err) {
              err.message = "getGamesByUserPromise-error";
              reject(err);
            } else {
              if (result) {
                resolve(result);
              }
            }
          }
        );
      }
    );
    const gamesByUser = await getGamesByUserPromise;
    if (gamesByUser.length) return gamesByUser[0];
    return;
  };
  protected async getIsWordleRunningByWordleId(wordleId: number) {
    const getIsWordleRunningPromise = new Promise<boolean>(function (
      resolve,
      reject
    ) {
      const isWordleRunningRunningQuery = `
    SELECT
      is_wordle_running 
    FROM
      wordles
    WHERE
      wordle_id = ? 
      `;

      connection.query(
        isWordleRunningRunningQuery,
        [wordleId],
        function (err, result) {
          if (err) {
            reject(err);
          } else {
            console.log(result, wordleId, "res a wordleId nnop");
            resolve(result[0].is_wordle_running);
          }
        }
      );
    });
    return getIsWordleRunningPromise;
  }
  protected getCreateTablePromise = async function () {
    let createWordleTablePromise = new Promise<void>(function (
      resolve,
      reject
    ) {
      const createWordlesTableQuery = `CREATE TABLE IF NOT EXISTS wordles (
              wordle_id INT AUTO_INCREMENT PRIMARY KEY,
              word VARCHAR(255) NOT NULL,
              contestant INT NOT NULL,
              user_address VARCHAR(255) NOT NULL, 
              is_wordle_running BOOLEAN NOT NULL, 
              has_user_won BOOLEAN NOT NULL,
              attempts INT NOT NULL,
              start_time BIGINT NOT NULL,
              end_time BIGINT,
              play_time BIGINT
            )`;
      connection.query(createWordlesTableQuery, async function (err, result) {
        if (err) {
          console.error(err, "error creating wordles table");
          reject(err);
        } else if (result) {
          resolve();
        }
      });
    });
    return createWordleTablePromise;
  };
  protected async getStartTime(wordleId: number) {
    const getStartTimePromise = new Promise<number>(function (resolve, reject) {
      const getStartTimeQuery =
        "SELECT start_time FROM wordles WHERE wordle_id = ?";

      connection.query(
        getStartTimeQuery,
        [wordleId],
        function (error, results) {
          if (error) reject(error);
          if (results) resolve(results[0].start_time);
        }
      );
    });

    const start_time = await getStartTimePromise;
    return start_time;
  }
  getScoreByContestant = async function (_contestant: number) {
    const getScoreByContestantPromise = new Promise<any>(function (
      resolve,
      reject
    ) {
      const getWordleGamesQuery = `
    SELECT
      play_time, attempts, has_user_won, is_wordle_running
    FROM
      wordles
    WHERE 
      contestant = ?
      `;

      connection.query(
        getWordleGamesQuery,
        [_contestant],
        function (err, result) {
          if (err) {
            err.message = "getGamesByUserPromise-error";
            reject(err);
          } else {
            if (result) {
              // console.log(result, "das");
              resolve(result);
            }
          }
        }
      );
    });
    const gamesByUser = await getScoreByContestantPromise;
    if (gamesByUser.length) return gamesByUser[0];
    return;
  };
  async endGame(wordleId: number): Promise<void> {
    const updateQuery = `
    UPDATE
      wordles
    SET
      is_wordle_running = false, attempts = 1000
    WHERE
    wordle_id = ?`;

    await new Promise<void>((resolve, reject) => {
      connection.query(updateQuery, [wordleId], (error, _results, _fields) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }
}

export const wordle = new wordleClass();
