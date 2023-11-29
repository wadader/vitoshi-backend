import { ResultSetHeader } from "mysql2";
import { env_Vars } from "../../config/config";
import { connection, drizzleDb } from "../../database/database";
import {
  getErr_ProfileNotCreated,
  profileNotFoundSqlMessage,
} from "../../types/error";
import {
  AttemptedWord,
  AttemptedWordChar,
  CompletedWordleRecord,
  CorrectWord,
  WordleGameStatus,
  HighScore,
  IsWordleRunning,
  Start_Time,
  TimeFrame,
  WordAndAttempts,
  WordleWordInformation,
} from "../../types/wordle";
import { wordles } from "../../drizzle/schema/schema";

import { DetailsForWinner, Tx } from "../../types/headToHead";
import { getRandomWord } from "../../controllers/games/wordle/utils";
import { checkAndDeclareIfWinner } from "../../controllers/headToHead/headToHead";
import { NUMBER_OF_PLAYERS } from "../../controllers/headToHead/consts";

const MAX_ATTEMPTS_ALLOWED = 6;

export class Wordle {
  constructor() {
    let createWordleTablePromise = new Promise<void>(function (
      resolve,
      reject
    ) {
      const wordleGameTimeInMsPlusOne =
        env_Vars.Game.WORDLE_GAMETIME_SECONDS * 1000 + 1;

      const isScoreDefinedSqlString = `WHEN score IS NOT NULL THEN`;

      const createWordlesTableQuery = `CREATE TABLE IF NOT EXISTS wordles (
          wordle_id INT AUTO_INCREMENT PRIMARY KEY,
          word VARCHAR(255) NOT NULL,
          player_id INT NOT NULL,
          is_wordle_running BOOLEAN NOT NULL,
          has_user_won BOOLEAN NOT NULL DEFAULT false,
          attempts INT NOT NULL DEFAULT 0,
          start_time BIGINT NOT NULL,
          end_time BIGINT,
          play_time BIGINT DEFAULT NULL,
          score DOUBLE AS (CASE
                              WHEN play_time IS NOT NULL THEN
                                CASE
                                  WHEN attempts < 2 THEN (${wordleGameTimeInMsPlusOne} - play_time)
                                ELSE
                                (${wordleGameTimeInMsPlusOne} - play_time) * (1-(0.05*POWER(2,attempts-2)))
                                END
                              ELSE 
                                NULL 
                              END) STORED,
          normalized_score FLOAT AS (CASE
                                        ${isScoreDefinedSqlString}
                                            1000 * ( (score) / ${wordleGameTimeInMsPlusOne})
                                     ELSE 
                                        NULL
                                     END) STORED,
          is_wordle_complete BOOLEAN NOT NULL DEFAULT false,                           
          head_to_head_id INT,
          FOREIGN KEY (player_id) REFERENCES players(player_id),
          FOREIGN KEY (head_to_head_id) REFERENCES head_to_head(id)

      );`;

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

  insertInTxAndGetDetails = async (
    _headToHeadId: number,
    _playerId: number,
    _gameID: number,
    tx: Tx
  ): Promise<{ startTime: number }> => {
    try {
      let wordForGameId: string;
      const wordForGameIdObject = this.gameIdToWord.get(_gameID);

      if (wordForGameIdObject) {
        const { count, word } = wordForGameIdObject;
        wordForGameId = word;
        this.gameIdToWord.set(_gameID, { count: count + 1, word: word });
      } else {
        const randomWord = getRandomWord();
        this.gameIdToWord.set(_gameID, { count: 1, word: randomWord });
        wordForGameId = randomWord;
      }

      const startTime = Date.now();

      const result = await tx.insert(wordles).values({
        playerId: _playerId,
        headToHeadId: _headToHeadId,
        word: wordForGameId,
        attempts: 0,
        isWordleRunning: true,
        startTime,
      });

      const gameTimeInSeconds = env_Vars.Game.WORDLE_GAMETIME_SECONDS;

      const detailsForWinner: DetailsForWinner = {
        gameType: "wordle",
        gameID: _gameID,
        numberOfPlayers: NUMBER_OF_PLAYERS,
        headToHeadId: _headToHeadId,
      };

      setTimeout(async () => {
        await this.abandonWordle(result[0].insertId);
        checkAndDeclareIfWinner(result[0].insertId, detailsForWinner);
      }, Number(gameTimeInSeconds) * 1000);

      return { startTime };
    } catch (e) {
      console.error("Wordles-insertHeadToHead-error:", e);
      throw e;
    }
  };

  async createAndGetDetails(
    userAddress: string,
    word: string
  ): Promise<{ createdWordleId: number; startTime: number }> {
    const startTime = Date.now();

    const insertPromise = new Promise<number>((resolve, reject) => {
      // Single query to insert a wordle record using a subquery to fetch player_id
      connection.query(
        "INSERT INTO wordles (word, player_id, is_wordle_running, has_user_won, attempts, start_time) VALUES (?, (SELECT player_id FROM players WHERE user_address = ? LIMIT 1), true, false, 0, ?)",
        [word, userAddress, startTime],
        (error, results) => {
          if (error) {
            if (error.message === profileNotFoundSqlMessage) {
              reject(getErr_ProfileNotCreated(userAddress));
            }
            reject(error);
          } else {
            let res = results as ResultSetHeader;
            resolve(res.insertId);
          }
        }
      );
    });

    const createdWordleId = await insertPromise;
    return {
      createdWordleId,
      startTime,
    };
  }

  async checkGameStatus(
    user_word_arr: AttemptedWordChar[],
    wordleId: number,
    misplacedLetters: string[],
    correctLetters: string[]
  ): Promise<WordleGameStatus> {
    try {
      const isWordleRunning = await this.getIsWordleRunnig(wordleId);
      if (!isWordleRunning) return { game_already_over: true, attempts: 0 };

      const getCorrectWordFromWordIdQuery = `
        SELECT
          word,attempts 
        FROM
          wordles
        WHERE
          wordle_id = ? 
          `;

      const createResultFunc = this.createResultObj;

      const res: WordleGameStatus = await new Promise<WordleGameStatus>(
        (resolve, reject) => {
          connection.query(
            getCorrectWordFromWordIdQuery,
            [wordleId],
            function (error, resultsUntyped) {
              if (error) {
                reject(error);
              }
              if (
                resultsUntyped &&
                Array.isArray(resultsUntyped) &&
                resultsUntyped.length
              ) {
                let results = resultsUntyped as WordAndAttempts;
                const numberOfAttempts = results[0].attempts;
                let correct = true;
                let resArr: AttemptedWordChar[] = [];

                let correctWordArrSplit = String(results[0].word).split("");
                let correctWord = String(results[0].word);
                for (let index = 0; index < user_word_arr.length; index++) {
                  const character = user_word_arr[index].value;

                  if (character !== correctWordArrSplit[index]) {
                    if (correctWord.includes(String(character).toUpperCase())) {
                      //is in the word but in the wrong spot and not repeated
                      misplacedLetters.push(user_word_arr[index].value);
                      resArr.push(
                        createResultFunc(
                          user_word_arr[index].value,
                          true,
                          false,
                          true
                        )
                      );
                    } else {
                      resArr.push(
                        createResultFunc(
                          user_word_arr[index].value,
                          true,
                          false,
                          false
                        )
                      );
                    }
                    correct = false;
                  } else {
                    correctLetters.push(user_word_arr[index].value);

                    if (index == 4 && character == correctWordArrSplit[index]) {
                      resArr.push(
                        createResultFunc(
                          user_word_arr[index].value,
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
                          user_word_arr[index].value,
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
    has_user_won: boolean,
    attempts: number
  ): Promise<
    | { updateSuccessful: false }
    | {
        updateSuccessful: true;
        did_user_lose: boolean;
        play_time: undefined | number;
      }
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
        play_time = ?,
        is_wordle_complete = ?
      WHERE
        wordle_id = ?`;

      const did_user_lose =
        !has_user_won && attempts + 1 === MAX_ATTEMPTS_ALLOWED;

      const isWordleComplete = has_user_won || did_user_lose;

      return new Promise<{
        updateSuccessful: true;
        did_user_lose: boolean;
        play_time: undefined | number;
      }>((resolve, reject) => {
        connection.query(
          updateQuery,
          [
            !isWordleComplete,
            has_user_won,
            end_time,
            play_time,
            isWordleComplete,
            wordleId,
          ],
          (error, _results, _fields) => {
            if (error) {
              reject(error);
            } else {
              resolve({ updateSuccessful: true, did_user_lose, play_time });
            }
          }
        );
      });
    } catch (error) {
      console.error(`Error updating wordles table: ${error}`);
      throw error;
    }
  }

  getNormalizedScore = async (wordle_id: number): Promise<number | null> => {
    return new Promise((resolve, reject) => {
      const sql = "SELECT normalized_score FROM wordles WHERE wordle_id = ?";
      connection.query<NormalizedScore>(sql, [wordle_id], (error, results) => {
        if (error) {
          reject(error);
          return;
        }

        if (Array.isArray(results)) {
          if (results.length === 0) {
            resolve(null);
            return;
          }

          const score = results[0].normalized_score;
          resolve(score ? parseFloat(score) : null);
        }
      });
    });
  };

  getCompletedGames = async (timeFrame: TimeFrame) => {
    const timeCondition = this.getTimeCondition(timeFrame);

    const getAllCompletedWordles = new Promise<CompletedWordleRecord[]>(
      (resolve, reject) => {
        const getDidPass = `
            ${this.completedGames_SqlString}
            ${timeCondition}
       ${this.OrderBySqlString}
          `;

        connection.query(getDidPass, function (err, result) {
          if (err) {
            reject(err);
          } else resolve(result as CompletedWordleRecord[]);
        });
      }
    );

    const getDistinctPlayersCount = new Promise<{ user_count: number }>(
      function (resolve, reject) {
        const usersCountQuery = `
      SELECT
        COUNT(DISTINCT(player_id)) as user_count
      FROM
        wordles
      WHERE
        has_user_won = 1
        ${timeCondition}
      `;
        connection.query(usersCountQuery, function (err, result) {
          if (err) reject(err);
          else if (Array.isArray(result))
            resolve(result[0] as { user_count: number });
        });
      }
    );

    return Promise.all([getAllCompletedWordles, getDistinctPlayersCount]);
  };

  async getCompletedGamesByUserAddress(
    userAddress: string,
    timeFrame: TimeFrame
  ) {
    const timeCondition = this.getTimeCondition(timeFrame);

    const getCompletedGamesPromise = new Promise<CompletedWordleRecord[]>(
      (resolve, reject) => {
        const getCompletedGamesQuery = `
          ${this.completedGames_SqlString} AND user_address = ?
            ${timeCondition}
        ${this.OrderBySqlString}
        `;

        connection.query(
          getCompletedGamesQuery,
          [userAddress],
          function (err, result) {
            if (err) {
              reject(err);
            } else {
              resolve(result as CompletedWordleRecord[]);
            }
          }
        );
      }
    );

    return getCompletedGamesPromise;
  }

  getScoresInRange = async (
    startDate: string,
    endDate: string,
    limit?: number
  ) => {
    // Validate date format

    const invalidFormat =
      'Invalid date format. Dates should be in the format : "DD-MM-YYYY"';
    const dateRegEx = /^\d{2}-\d{2}-\d{4}$/;
    if (!dateRegEx.test(startDate) || !dateRegEx.test(endDate)) {
      throw new Error(invalidFormat);
    }

    // Convert dates to Unix timestamps in milliseconds
    const start = new Date(startDate.split("-").reverse().join("-")).getTime();
    const end = new Date(endDate.split("-").reverse().join("-")).getTime();

    if (!start || !end) throw new Error(invalidFormat);
    if (end <= start) {
      throw new Error("endDate must be greater than startDate");
    }

    let limitCondition = "";
    if (limit && typeof limit === "number" && limit > 0) {
      limitCondition = `LIMIT ${limit}`;
    }

    const getGamesQuery = `
    SELECT
      p.user_address, p.user_name, w.word, w.has_user_won, w.start_time, w.play_time, w.attempts, w.normalized_score
    FROM
      wordles w
    JOIN 
      players p ON w.player_id = p.player_id
    WHERE
      w.has_user_won = true
    AND
      w.start_time >= ? AND w.end_time < ?
   ${this.OrderBySqlString}
    ${limitCondition}
    `;

    const queryPromise = new Promise<
      {
        user_address: string;
        word: string;
        has_user_won: boolean;
        start_time: BigInt;
        play_time: number;
        attempts: number;
        normalized_score: number;
      }[]
    >((resolve, rejects) => {
      connection.query(getGamesQuery, [start, end], (err, results) => {
        if (err) {
          console.error(err);
          rejects(err);
        }

        resolve(
          results as {
            user_address: string;
            word: string;
            has_user_won: boolean;
            start_time: BigInt;
            play_time: number;
            attempts: number;
            normalized_score: number;
          }[]
        );
      });
    });

    const highScoresRaw = await queryPromise;
    const highScores = highScoresRaw.map((score) => {
      const playTimeInSeconds =
        (score.play_time / 1000).toFixed(2) + " seconds";
      const startDate = new Date(Number(score.start_time)).toUTCString();

      const scoreParsed: HighScore = { ...score, playTimeInSeconds, startDate };
      delete scoreParsed.play_time;
      delete scoreParsed.start_time;
      return scoreParsed;
    });
    return highScores;
  };

  protected getWordByWordleId(wordle_id: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const query = `SELECT word FROM wordles WHERE wordle_id = ?`;
      connection.query(query, [wordle_id], function (err, result) {
        if (err) {
          console.error(err, "error getting word by wordle_id");
          reject(err);
        } else if (Array.isArray(result) && result.length > 0) {
          const resultAsWord = result as unknown as { word: string }[];
          resolve(resultAsWord[0].word);
        } else {
          reject(new Error("No record found for the provided wordle_id"));
        }
      });
    });
  }

  removeInWordDuplicates = async (
    wordInfo: WordleWordInformation,
    responseArr: AttemptedWordChar[]
  ): Promise<AttemptedWordChar[]> => {
    const { wordleId, attemptedWord } = wordInfo;
    const correctWordInfo = await this.getCorrectWordInformation(wordleId);
    const attemptedWordInfo = this.getAttemptedWordInformation(
      attemptedWord,
      responseArr
    );

    const attemptedWordLetters = Object.keys(attemptedWordInfo);

    for (let i = 0; i < attemptedWordLetters.length; i++) {
      const letter = attemptedWordLetters[i];
      const attemptedWordLetter = attemptedWordInfo[letter];
      const correctWordLetterFreq = correctWordInfo[letter];

      if (
        attemptedWordLetter &&
        correctWordLetterFreq &&
        attemptedWordLetter.total > correctWordLetterFreq
      ) {
        const difference = attemptedWordLetter.total - correctWordLetterFreq;

        let j = 0;
        let lettersRemoved = 0;

        while (lettersRemoved < difference) {
          const attemptedWordChar = responseArr[j];

          if (attemptedWordChar.value.toLowerCase() === letter.toLowerCase()) {
            const shouldRemove =
              attemptedWordChar.is_in_word && !attemptedWordChar.correct;
            if (shouldRemove) {
              attemptedWordChar.cancelled = true;
              lettersRemoved++;
            }
          }
          j++;
        }
      }
    }
    return responseArr;
  };

  protected getCorrectWordInformation = async (
    wordleId: number
  ): Promise<CorrectWord> => {
    const wordInfo: CorrectWord = {};

    const correctWord = await this.getWordByWordleId(wordleId);

    const correctWordArr = correctWord.split("");

    correctWordArr.forEach((letter) => {
      if (wordInfo[letter]) wordInfo[letter] = wordInfo[letter] + 1;
      else wordInfo[letter] = 1;
    });

    return wordInfo;
  };

  protected getAttemptedWordInformation(
    word: string,
    responseArr: AttemptedWordChar[]
  ): AttemptedWord {
    let wordInfo: AttemptedWord = {};

    for (let i = 0; i < word.length; i++) {
      let char = word[i];
      let response = responseArr[i];

      if (!wordInfo[char]) {
        wordInfo[char] = {
          correct: 0,
          is_in_word: 0,
          total: 0,
        };
      }

      const charInfo = wordInfo[char];
      if (charInfo) {
        if (response.correct || response.is_in_word) {
          charInfo.total += 1;

          if (response.correct) {
            charInfo.correct += 1;
          }

          if (response.is_in_word === true) {
            charInfo.is_in_word += 1;
          }
        }
      }
    }

    return wordInfo;
  }

  async getTimesGamePlayedToday(userAddress: string): Promise<number> {
    const dailyTimeCondition = this.getTimeCondition("daily");

    const getCompletedGamesPromise = new Promise<{ game_count: number }[]>(
      function (resolve, reject) {
        const getCompletedGamesQuery = `
        SELECT
          COUNT(wordle_id) as game_count
        FROM
          wordles w
        INNER JOIN
          players p on w.player_id = p.player_id
        WHERE
          p.user_address = ?
          ${dailyTimeCondition}
      `;

        connection.query(
          getCompletedGamesQuery,
          [userAddress],
          function (err, result) {
            if (err) {
              reject(err);
            } else {
              if (result && Array.isArray(result) && result.length)
                resolve(result as { game_count: number }[]);
            }
          }
        );
      }
    );

    return (await getCompletedGamesPromise)[0].game_count;
  }

  async abandonWordle(
    wordleId: number
  ): Promise<{ abandonSuccess: boolean } | void> {
    try {
      const isWorldeRunning = await this.getIsWordleRunnig(wordleId);
      if (!isWorldeRunning) return;

      console.log(`wordle-id: ${wordleId} - not finished. Abandoning`);

      const updateQuery = `
    UPDATE
      wordles
    SET
      is_wordle_running = false, attempts = 1000,is_wordle_complete = true
    WHERE
     wordle_id = ?`;

      return new Promise<any>((resolve, reject) => {
        connection.query(
          updateQuery,
          [wordleId],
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

  clearGameToWord = (_gameId: number) => {
    this.gameIdToWord.delete(_gameId);
  };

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
          } else {
            let result_Typed = result as IsWordleRunning;
            resolve(result_Typed[0].is_wordle_running);
          }
        }
      );
    });
    return getIsWordleRunningPromise;
  }

  protected getTimeCondition(timeFrame: TimeFrame) {
    let timeCondition = "";

    if (timeFrame === "daily") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      timeCondition = `AND start_time >= ${today.getTime()} AND start_time < ${tomorrow.getTime()}`;
    } else if (timeFrame === "weekly") {
      const today = new Date();
      const startOfWeek =
        today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1);
      const endOfWeek = startOfWeek + 6;

      const startOfWeekDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        startOfWeek
      );
      startOfWeekDate.setHours(0, 0, 0, 0);
      const endOfWeekDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        endOfWeek
      );
      endOfWeekDate.setHours(23, 59, 59, 999);

      timeCondition = `AND start_time >= ${startOfWeekDate.getTime()} AND start_time <= ${endOfWeekDate.getTime()}`;
    }

    return timeCondition;
  }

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
            if (Array.isArray(result) && result.length) {
              let result_Typed = result as IsWordleRunning;
              resolve(result_Typed[0].is_wordle_running);
            } else reject("no game with that id found");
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
          else if (results) {
            let resultsTyped = results as Start_Time;
            resolve(resultsTyped[0].start_time);
          }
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
  ): AttemptedWordChar {
    return {
      value,
      checked,
      correct,
      is_in_word,
    };
  }

  protected gameIdToWord = new Map<number, { count: number; word: string }>();

  protected completedGames_SqlString = `SELECT
        w.play_time, 
        w.attempts,
        w.normalized_score,
        p.user_name,
        p.pfp_location,
        p.user_address
      FROM
        wordles w
      INNER JOIN
        players p
      ON
        w.player_id = p.player_id
      WHERE
        has_user_won = 1
`;

  protected OrderBySqlString = `
ORDER BY
  normalized_score DESC, play_time ASC, attempts ASC`;
}

interface NormalizedScore extends ResultSetHeader {
  normalized_score: number;
}
