import { connection } from "../../database/database";
import { CompletedWordleRecord, Word, WordleRecord } from "../../types/wordle";

class wordleClass {
  constructor() {
    let createWordleTablePromise = new Promise<void>(function (
      resolve,
      reject
    ) {
      const createWordlesTableQuery = `CREATE TABLE IF NOT EXISTS wordles (
                wordle_id INT AUTO_INCREMENT PRIMARY KEY,
                word VARCHAR(255) NOT NULL,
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

    createWordleTablePromise
      .then(() => {
        console.log("constructed wordle class. This message will appear once");
      })
      .catch((e) => {
        console.error("error constructing wordle");
        throw e;
      });
  }

  createWordleAndGetWordleId(
    userAddress: string,
    word: string
  ): Promise<{ createdWordleId: number }> {
    const wordleRecord: WordleRecord = {
      word,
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

  async checkGameStatus(
    user_word: Word[],
    wordleId: number,
    user_address: string,
    misplacedLetters: string[],
    correctLetters: string[]
  ): Promise<GameStatus> {
    try {
      const isWordleRunning = await this.getIsWordleRunnig(wordleId);
      if (!isWordleRunning) return { game_already_over: true, attempts: 0 };

      const getWordFromWordIdQuery =
        "SELECT word,attempts FROM wordles WHERE wordle_id = ? AND user_address = ?";

      const createResultFunc = this.createResultObj;

      const res: GameStatus = await new Promise<GameStatus>(
        (resolve, reject) => {
          connection.query(
            getWordFromWordIdQuery,
            [wordleId, user_address],
            function (
              error,
              results: [{ word: string; attempts: number }] | []
            ) {
              if (error) {
                reject(error);
              }
              if (results.length) {
                const numberOfAttempts = results[0].attempts;
                let correct = true;
                let resArr: Word[] = [];

                let wordArrSplit = String(results[0].word).split("");
                let gameWord = String(results[0].word);
                for (let index = 0; index < user_word.length; index++) {
                  const character = user_word[index].value;

                  if (character !== wordArrSplit[index]) {
                    if (
                      gameWord.includes(String(character).toUpperCase()) &&
                      !misplacedLetters.includes(user_word[index].value) &&
                      !correctLetters.includes(String(character).toUpperCase())
                    ) {
                      //is in the word but in the wrong spot and not repeated
                      misplacedLetters.push(user_word[index].value);
                      resArr.push(
                        createResultFunc(
                          user_word[index].value,
                          true,
                          false,
                          true
                        )
                      );
                    } else {
                      resArr.push(
                        createResultFunc(
                          user_word[index].value,
                          true,
                          false,
                          false
                        )
                      );
                    }
                    correct = false;
                  } else {
                    correctLetters.push(user_word[index].value);

                    if (index == 4 && character == wordArrSplit[index]) {
                      resArr.push(
                        createResultFunc(
                          user_word[index].value,
                          true,
                          true,
                          true
                        )
                      );
                      resolve({
                        game_already_over: false,
                        user_won: correct,
                        responseArr: resArr,
                        attempts: numberOfAttempts,
                      });
                    } else {
                      resArr.push(
                        createResultFunc(
                          user_word[index].value,
                          true,
                          true,
                          true
                        )
                      );
                    }
                  }
                }
                resolve({
                  game_already_over: false,
                  user_won: correct,
                  responseArr: resArr,
                  attempts: numberOfAttempts,
                });
              }
            }
          );
        }
      );
      return res;
    } catch (error) {
      console.error(`Error updating wordles table: ${error}`);
      throw error;
    }
  }

  async updateWordleRecord(
    wordleId: number,
    user_address: string,
    has_user_won: boolean,
    attempts: number
  ): Promise<
    | { updateSuccessful: false }
    | { updateSuccessful: true; did_user_lose: boolean }
  > {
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
        wordle_id = ? AND user_address = ?`;

      const did_user_lose = !has_user_won && attempts + 1 === 6;

      const shouldWorldeRun = !(has_user_won || did_user_lose);

      return new Promise<
        | { updateSuccessful: false }
        | { updateSuccessful: true; did_user_lose: boolean }
      >((resolve, reject) => {
        connection.query(
          updateQuery,
          [
            shouldWorldeRun,
            has_user_won,
            end_time,
            play_time,
            wordleId,
            user_address,
          ],
          (error, _results, _fields) => {
            if (error) {
              reject({ updateSuccessful: false });
            } else {
              resolve({ updateSuccessful: true, did_user_lose });
            }
          }
        );
      });
    } catch (error) {
      console.error(`Error updating wordles table: ${error}`);
      throw error;
    }
  }

  async getAllCompletedGames() {
    const getAllCompletedWordlesPromise = new Promise<CompletedWordleRecord[]>(
      function (resolve, reject) {
        const getDidPass = `
    SELECT
      user_address, play_time, attempts
    FROM
      wordles
    WHERE
      has_user_won = 1
    ORDER BY
      play_time ASC, attempts ASC
      `;

        connection.query(getDidPass, function (err, result) {
          if (err) {
            reject(err);
          } else resolve(result);
        });
      }
    );
    return getAllCompletedWordlesPromise;
  }

  howManyGamesInThePast_X_Hours = async (
    userAddress: string,
    X_hours: number
  ): Promise<number> => {
    if (!Number.isInteger(X_hours) || X_hours < 0) {
      throw new Error("X_hours must be a non-negative integer.");
    }

    const startTimesArr = await this.getStartTimesByUserAddress(userAddress);
    const pastTime: Date = new Date(
      new Date().getTime() - X_hours * 60 * 60 * 1000
    );

    const count: number = startTimesArr.reduce(
      (acc: number, game: { start_time: BigInt }) => {
        const startTime: Date = new Date(Number(game.start_time));
        if (startTime >= pastTime) {
          return acc + 1;
        } else {
          return acc;
        }
      },
      0
    );

    return count;
  };

  protected async getStartTimesByUserAddress(userAddress: string) {
    const getCompletedGamesPromise = new Promise<{ start_time: BigInt }[]>(
      function (resolve, reject) {
        const getCompletedGamesQuery = `
        SELECT
          start_time
        FROM
          wordles
        WHERE
          user_address = ?
      `;

        connection.query(
          getCompletedGamesQuery,
          [userAddress],
          function (err, result) {
            if (err) {
              reject(err);
            } else {
              resolve(result);
            }
          }
        );
      }
    );

    return getCompletedGamesPromise;
  }

  async getCompletedGamesByUserAddress(userAddress: string) {
    const getCompletedGamesPromise = new Promise<CompletedWordleRecord[]>(
      function (resolve, reject) {
        const getCompletedGamesQuery = `
        SELECT
          user_address, play_time, attempts
        FROM
          wordles
        WHERE
          has_user_won = true AND user_address = ?
        ORDER BY
          play_time ASC, attempts ASC
      `;

        connection.query(
          getCompletedGamesQuery,
          [userAddress],
          function (err, result) {
            if (err) {
              reject(err);
            } else {
              resolve(result);
            }
          }
        );
      }
    );

    return getCompletedGamesPromise;
  }

  async abandonWordle(
    wordleId: number,
    userAddress: string
  ): Promise<{ abandonSuccess: boolean } | void> {
    try {
      const isWorldeRunning = await this.getIsWordleRunnig(wordleId);
      if (!isWorldeRunning) return;

      console.log(`wordle-id: ${wordleId} - not finished. Abandoning`);

      const updateQuery = `
    UPDATE
      wordles
    SET
      is_wordle_running = false, attempts = 1000
    WHERE
     wordle_id = ? AND user_address= ?`;

      return new Promise<any>((resolve, reject) => {
        connection.query(
          updateQuery,
          [wordleId, userAddress],
          (error, _results, _fields) => {
            if (error) {
              reject({ abandonSuccess: false });
            } else {
              resolve({ abandonSuccess: true });
            }
          }
        );
      });
    } catch (e) {
      console.error("abandonWordle-e:", e);
    }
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

  getGamesByUserAddress = async function (_userAddress: string) {
    const getGamesByUserPromise = new Promise<
      [{ play_time: number; attempts: number; start_time: BigInt }] | []
    >(function (resolve, reject) {
      const getWordleGamesQuery = `
    SELECT
      play_time,attempts,start_time
    FROM
      wordles
    WHERE 
      user_address = ?
      `;

      connection.query(
        getWordleGamesQuery,
        [_userAddress],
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
    });
    const gamesByUser = await getGamesByUserPromise;
    if (gamesByUser.length) return gamesByUser[0];
    return;
  };

  protected async getIsWordleRunnig(wordleId: number) {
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
            if (result.length) resolve(result[0].is_wordle_running);
            else reject("no game with that id found");
          }
        }
      );
    });
    return getIsWordleRunningPromise;
  }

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

  protected createResultObj(
    value: string,
    checked: boolean,
    correct: boolean,
    is_in_word: boolean
  ): Word {
    const resultObj: Word = {
      value,
      checked,
      correct,
      is_in_word,
    };

    if (correct) resultObj.is_in_word = "isAlsoCorrect";

    return resultObj;
  }
}

export const wordle = new wordleClass();

// Define a new interface for return type
interface GameStatus {
  game_already_over: boolean;
  attempts: number;
  user_won?: boolean;
  responseArr?: Word[];
}
