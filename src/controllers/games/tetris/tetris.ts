import { NextFunction, Request, Response } from "express";
import { Socket } from "socket.io";
import { userDisconnectTimerMap } from "../../../app";

import { connection } from "../../../database/database";

import {
  SocketUserDetails,
  CompletedTetrisRecord,
  scoreAddedType,
  ScorePayload,
  scoreToAddEnum,
  TetrisTimeouts,
  TetrisCreated,
} from "../../../types/tetris";
import { env_Vars } from "../../../config/config";
import { NoGameForContestant } from "../../../types/error";
import { MysqlError } from "mysql";
import { encryptor } from "../../../utils/Encryption";
import { SocketWithEvents } from "../../../types/socket";

const PIECE_GENERATE_TIMEOUT = 20;
const PIECE_DROPPED_TIMEOUT = 7;
const RECONNECT_WAIT_TIME_IN_SECONDS = 4;

const addScoreFromRowsClearedGuard = (_: any): never => {
  throw new Error("Invalid Score");
};

export const startTetris_RestRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const contestant = req.body.contestant as string | undefined | null;
    const userAddress = req.body.userAddress as string | undefined | null;

    if (
      contestant === undefined ||
      contestant === null ||
      userAddress === null ||
      userAddress === undefined
    )
      return res.status(400).json({ message: "user details missing" });

    console.log(userAddress, contestant, "Starting Tetris");

    createTetrisTableIfNotExists();

    const userScore = await getTetrisGameScoreForContestant(Number(contestant));
    if (userScore)
      return res.status(400).json({
        alreadyPlayed: true,
        message: "This contestant has already played this round",
      });

    const gameCreated = await createTetrisGame(userAddress, Number(contestant));

    res.status(201).json(gameCreated);
  } catch (e) {
    console.error("startPairs_RestRequest,e:", e);
    return res
      .status(500)
      .json({ message: "an internal error occurred creating Tetris" });
  }
};

const startTetris = async (
  { userAddress, contestant }: SocketUserDetails,
  createdTetrisGameId: number,
  socket: SocketWithEvents
) => {
  try {
    if (userAddress === undefined || contestant === undefined)
      throw "tetris socket userAddress or contestant undefined";

    const tetrisTimeoutTimers: TetrisTimeouts = {
      timeoutGeneratedAfterXSeconds: PIECE_GENERATE_TIMEOUT,
      timeoutDroppedAfterYSeconds: PIECE_DROPPED_TIMEOUT,
      gameTotalTimeInSeconds: Number(TETRIS_GAMETIME_SECONDS),
    };

    const startTetrisPayload: SocketUserDetails = {
      userAddress,
      contestant,
    };

    if (createdTetrisGameId !== undefined && createdTetrisGameId !== null) {
      setUserTetrisTimeOutTimers(
        tetrisTimeoutTimers,
        userAddress,
        contestant,
        socket,
        startTetrisPayload
      );

      socket.emit("tetris:started", createdTetrisGameId);
    }
  } catch (e) {
    console.error(e, "error starting tetris");
    throw e;
  }
};

export const registerSocketTetrisHandlers = (socket: SocketWithEvents) => {
  const contestant = socket.data.contestant;
  const userAddress = socket.data.userAddress;
  const createdTetrisGameId = socket.data.createdTetrisGameId;

  if (
    contestant === undefined ||
    userAddress === undefined ||
    createdTetrisGameId === undefined
  )
    throw "socket details missing";

  const userDetails: SocketUserDetails = {
    userAddress,
    contestant,
  } as const;

  socket.on("tetris:score", (scorePayload) => {
    tetrisPlayerScored(scorePayload, userDetails);
  });

  socket.on("tetris:drop_fourth", () => {
    registerFourthPuzzleDrop(userDetails);
  });

  socket.on("tetris:new_piece", () => {
    newPuzzlePieceGenerated(userDetails);
  });

  socket.on("tetris:start", () => {
    startTetris(userDetails, createdTetrisGameId, socket);
  });

  socket.on("tetris:end", () => {
    endTetris(userDetails, socket);
  });
};

export const onConnection = (socket: SocketWithEvents) => {
  const user_address = socket.data.userAddress;
  const contestant = socket.data.contestant;

  if (user_address === undefined || contestant === undefined)
    return console.error("onConnection failed-details missing");

  const userClickIdentifier = `${user_address}-${contestant}`;
  const userDisconnectTimer = userDisconnectTimerMap.get(userClickIdentifier);
  if (userDisconnectTimer) {
    clearTimeout(userDisconnectTimer);
  }

  socket.on("disconnect", (reason) => {
    console.log(socket.id, reason, "id, disconnect reason");
    if (reason === "server namespace disconnect") return;

    console.log(userClickIdentifier, "User Disconnected -Abandoning in 3s");
    const userDisconnectTimer = setTimeout(async () => {
      // abandon if game not ended.
      console.log("user socket disconnected, abandoning if not ended");
      await abandonTetrisGame(user_address, contestant, socket);
    }, RECONNECT_WAIT_TIME_IN_SECONDS * 1000);

    userDisconnectTimerMap.set(userClickIdentifier, userDisconnectTimer);
  });

  registerSocketTetrisHandlers(socket);
};

export const getTetrisScoreEndpoint = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    createTetrisTableIfNotExists();
    const contestant = req.query.contestant;

    if (contestant === undefined || contestant === null)
      return res.status(400).json({ message: "contestant missing" });
    const tetrisGameScore = await getTetrisGameScoreForContestant(
      Number(contestant)
    );

    if (!tetrisGameScore) {
      const noGameFoundForContestant: NoGameForContestant = {
        message: "no game found for contestant",
        game: "tetris",
      };
      res.status(404).json({ ...noGameFoundForContestant });
      return;
    }

    res.status(200).json({ score: tetrisGameScore.total_score });
  } catch (e) {
    console.log(e, "error");
    res.status(500).json({});
  }
};

export const getCompletedTetrisData = (req: Request, res: Response) => {
  try {
    createTetrisTableIfNotExists();

    // Get the userAddress from the query parameters
    const userAddress = req.query.userAddress as string;

    // SQL query to retrieve completed tetris data
    const query = `
    SELECT user_address, contestant, play_time, total_score
    FROM tetris
    WHERE is_tetris_running = false
      AND end_time IS NOT NULL
      AND play_time IS NOT NULL
      AND total_score IS NOT NULL
    ORDER BY
      total_score DESC,play_time ASC
  `;

    // Execute the query to retrieve all completed tetris data
    connection.query(
      query,
      (error: MysqlError, results: CompletedTetrisRecord[]) => {
        if (error) {
          throw error;
        } else {
          // If userAddress is provided, execute the second query to retrieve filtered tetris data
          if (userAddress) {
            // SQL query to retrieve filtered tetris data based on userAddress
            const filteredQuery = `
            SELECT user_address, contestant, play_time, total_score
            FROM tetris
            WHERE is_tetris_running = false
              AND end_time IS NOT NULL
              AND play_time IS NOT NULL
              AND total_score IS NOT NULL
              AND user_address = ?
            ORDER BY
              total_score DESC,play_time ASC
          `;

            // Execute the query to retrieve filtered tetris data
            connection.query(
              filteredQuery,
              [userAddress],
              (filteredError, filteredResults: CompletedTetrisRecord[]) => {
                if (filteredError) {
                  console.error(
                    "Error retrieving filtered tetris data:",
                    filteredError
                  );
                  res
                    .status(500)
                    .json({ error: "Failed to retrieve filtered tetris data" });
                } else {
                  // Create the response object with both arrays
                  const response = {
                    allRecords: results,
                    userRecords: filteredResults,
                  };

                  // Send the response as JSON
                  res.status(200).json(response);
                }
              }
            );
          } else {
            // If userAddress is not provided, send only the allRecords array
            const response = {
              allRecords: results,
            };

            res.status(200).json(response);
          }
        }
      }
    );
  } catch (e) {
    console.error("error-getCompletedTetrisData:", e);
    res
      .status(500)
      .json({ message: "error getting tetris games records. Try again later" });
  }
};

const endTetris = async (
  { userAddress, contestant }: SocketUserDetails,
  socket: Socket
) => {
  try {
    if (userAddress === undefined || contestant === undefined)
      throw "endTetris user details undefined";

    const playTime = await completeTetrisGameThenGetPlayTime(
      userAddress,
      contestant
    );

    if (playTime) {
      const score = await getTetrisGameScoreForContestant(contestant);
      console.log(score, "endTetris");
      socket.emit("tetris:ended", {
        score: score?.total_score,
        isAbandon: false,
      });
      const userClickIdentifier = `${userAddress}-${contestant}`;

      clearTimers(userClickIdentifier);

      socket.disconnect(true);
    } else console.log(playTime, "playtime : game ended - playtime problem");
  } catch (e) {
    console.error(e, "error ending tetris");
  }
};

export const abandonTetrisGame = async (
  _userAddress: string,
  _contestant: number,
  socket: Socket
) => {
  try {
    const getIsTetrisRunningPromise = new Promise<
      [{ is_tetris_running: boolean }]
    >(function (resolve, reject) {
      let getIsTetrisRunningQuery =
        "SELECT is_tetris_running from tetris WHERE user_address = ? AND contestant=?";

      connection.query(
        getIsTetrisRunningQuery,
        [_userAddress, _contestant],
        function (error, results, fields) {
          if (error) reject(error);
          resolve(results);
        }
      );
    });

    const isTetrisRunningResponse = await getIsTetrisRunningPromise;
    const isTetrisRunning = isTetrisRunningResponse[0].is_tetris_running;

    if (isTetrisRunning) {
      const abandonTetrisGamePromise = new Promise<void>(function (
        resolve,
        reject
      ) {
        const abandonTetrisGameQuery = `
        UPDATE tetris 
        SET is_tetris_running = false,
              end_time = NULL,
              play_time = NULL,
              total_score = NULL 
        WHERE user_address = ? AND 
              contestant = ?`;

        connection.query(
          abandonTetrisGameQuery,
          [_userAddress, _contestant],
          function (error, results, fields) {
            if (error) reject(error);
            resolve(results);
          }
        );
      });

      await abandonTetrisGamePromise;
      const userClickIdentifier = `${_userAddress}-${_contestant}`;
      clearTimers(userClickIdentifier);
      socket.emit("tetris:ended", { score: null, isAbandon: true });
      return true;
    } else {
      return false;
    }
  } catch (e) {
    console.error("abandonTetrisGame-error:", e);
  }
};

const createTetrisGameDetailsTableIfNotExists = async () => {
  let createTetrisDetailsTablePromise = new Promise<void>(function (
    resolve,
    reject
  ) {
    const createTetrisDetailsTableQuery = `CREATE TABLE IF NOT EXISTS tetris_game_details (
      tetris_game_detail_id INT AUTO_INCREMENT PRIMARY KEY,
      rows_cleared INT NOT NULL,
      score_added INT NOT NULL,
      time_submitted BIGINT NOT NULL,
      tetris_game_id INT NOT NULL,
      user_address VARCHAR(255) NOT NULL, 
      contestant INT NOT NULL,
      FOREIGN KEY (tetris_game_id) REFERENCES tetris (tetris_game_id)
    )`;

    connection.query(createTetrisDetailsTableQuery, function (err, result) {
      if (err) {
        console.log(err, "error creating pairs_grid table");
        reject(err);
      }
      if (result) {
      }
      resolve(result);
    });
  });
  await createTetrisDetailsTablePromise;
};

const createTetrisGame = async (
  user_address: string,
  contestant: number
): Promise<TetrisCreated> => {
  const gameIdentifierString = `${user_address}_${contestant}`;

  const game_identifier = encryptor.encrypt(Buffer.from(gameIdentifierString));

  const tetrisGameStartValues = {
    user_address,
    contestant,
    is_tetris_running: true,
    times_scored: 0,
    total_score: 0,
    start_time: Date.now(),
    game_identifier,
  };

  await createTetrisGameDetailsTableIfNotExists();

  const createTetrisGameQuery = "INSERT INTO tetris SET ?";

  let getCreatedTetrisGameIdPromise = new Promise<number>(function (
    resolve,
    reject
  ) {
    connection.query(
      createTetrisGameQuery,
      tetrisGameStartValues,
      function (error, results, fields) {
        if (error) return reject(error);
        if (results) {
          resolve(results.insertId);
        }
      }
    );
  });

  let createdTetrisGameId = await getCreatedTetrisGameIdPromise;
  return { createdTetrisGameId, gameIdentifier: game_identifier };
};

const addScoreTetrisGame = async (
  _userAddress: string,
  _contestant: number,
  _userTetrisGameId: number,
  _rowsCleared: number
) => {
  let scoreAdded: scoreAddedType;

  switch (_rowsCleared) {
    case 1:
      scoreAdded = scoreToAddEnum.oneRowCleared;
      break;
    case 2:
      scoreAdded = scoreToAddEnum.twoRowsCleared;
      break;
    case 3:
      scoreAdded = scoreToAddEnum.threeRowsCleared;
      break;
    case 4:
      scoreAdded = scoreToAddEnum.fourRowsCleared;
      break;
    default:
      addScoreFromRowsClearedGuard(_rowsCleared);
      break;
  }

  const updateTetrisWhenAddingScorePromise = new Promise(function (
    resolve,
    reject
  ) {
    const updateTetrisTotalScoreQuery = `
    UPDATE tetris
    SET
      times_scored = times_scored + 1,
      total_score = total_score + ? 
    WHERE
        user_address = ? AND contestant=?
    `;

    connection.query(
      updateTetrisTotalScoreQuery,
      [scoreAdded, _userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  const addTetris_ScorePromise = new Promise(function (resolve, reject) {
    const addTetris_ScoreQuery = `INSERT INTO tetris_game_details
      SET rows_cleared = ?,
          time_submitted = ?,
          score_added = ?,
          tetris_game_id = ?,
          user_address = ?,
          contestant = ?
      `;

    connection.query(
      addTetris_ScoreQuery,
      [
        _rowsCleared,
        Date.now(),
        scoreAdded,
        _userTetrisGameId,
        _userAddress,
        _contestant,
      ],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  Promise.all([updateTetrisWhenAddingScorePromise, addTetris_ScorePromise])
    .then((addScoreResults) => {
      // console.log(addScoreResults, "addScoreResults");
    })
    .catch((addScoreErrror) => {
      console.log(addScoreErrror, "addScoreErrror");
    });
};
``;

const getTetrisGameScoreForContestant = async (_contestant: number) => {
  const getTetrisGameScorePromise = new Promise<[{ total_score: number }]>(
    function (resolve, reject) {
      const getTetrisGameScoreQuery =
        "SELECT total_score FROM tetris WHERE contestant = ?";

      connection.query(
        getTetrisGameScoreQuery,
        [_contestant],
        function (err, result) {
          if (err) {
            console.error("getTetrisGameScore err:", err);
            reject(err);
          }
          if (result) {
            resolve(result);
          }
        }
      );
    }
  );

  const tetrisGameScore = await getTetrisGameScorePromise;
  if (tetrisGameScore.length) return tetrisGameScore[0];
  else return;
};

const getIsTetrisRunning = async (
  _userAddress: string,
  _contestant: number
) => {
  const getIsTetrisRunningPromise = new Promise<
    [{ is_tetris_running: boolean }]
  >(function (resolve, reject) {
    const getIsTetrisRunningQuery = `
      SELECT 
        is_tetris_running
      FROM
        tetris
      WHERE
        user_address = ? AND contestant = ?
      `;

    connection.query(
      getIsTetrisRunningQuery,
      [_userAddress, _contestant],
      function (error, results) {
        if (error) reject(error);
        if (results) resolve(results);
      }
    );
  });

  const isTetrisRunningResult = await getIsTetrisRunningPromise;
  const isTetrisRunning = isTetrisRunningResult[0].is_tetris_running;
  return isTetrisRunning;
};

const createTetrisTableIfNotExists = () => {
  const createTetrisTableQuery = `CREATE TABLE IF NOT EXISTS tetris (
      tetris_game_id INT AUTO_INCREMENT PRIMARY KEY, 
      user_address VARCHAR(255) NOT NULL, 
      contestant INT NOT NULL,
      is_tetris_running BOOLEAN,
      times_scored INT NOT NULL,
      total_score INT,
      start_time BIGINT NOT NULL,
      end_time BIGINT,
      play_time BIGINT,
      game_identifier VARBINARY(200)
          )`;

  connection.query(createTetrisTableQuery, function (err, result) {
    if (err) {
      console.log(err, "error creating tetris table");
    }
  });
};

const completeTetrisGameThenGetPlayTime = async (
  _userAddress: string,
  _contestant: number
) => {
  const isTetrisRunning = await getIsTetrisRunning(_userAddress, _contestant);
  if (!isTetrisRunning) return;

  const getTetrisGameStartTimePromise = new Promise<[{ start_time?: number }]>(
    function (resolve, reject) {
      const getStartTimeQuery =
        "SELECT start_time FROM tetris WHERE user_address = ? AND contestant = ? AND is_tetris_running = true";

      connection.query(
        getStartTimeQuery,
        [_userAddress, _contestant],
        function (error, results) {
          if (error) reject(error);
          if (results) resolve(results);
        }
      );
    }
  );

  const startTimeResponse = await getTetrisGameStartTimePromise;

  const TetrisStartTime = startTimeResponse[0].start_time;

  const endTime = Date.now();
  if (TetrisStartTime) {
    const playTime = endTime - TetrisStartTime;
    const completeTetrisGamePromise = new Promise<void>(function (
      resolve,
      reject
    ) {
      const completeGameQuery =
        "UPDATE tetris SET is_tetris_running = false, end_time = ?, play_time = ? WHERE user_address = ? AND contestant=? AND is_tetris_running = true";

      connection.query(
        completeGameQuery,
        [endTime, playTime, _userAddress, _contestant],
        function (error, results, fields) {
          if (error) reject(error);
          resolve(results);
        }
      );
    });

    await completeTetrisGamePromise;

    return playTime;
  }
};

const setUserTetrisTimeOutTimers = async (
  timeouts: TetrisTimeouts,
  _userAddress: string,
  _contestant: number,
  socket: Socket,
  startTetrisPayload: SocketUserDetails
) => {
  const {
    timeoutGeneratedAfterXSeconds,
    timeoutDroppedAfterYSeconds,
    gameTotalTimeInSeconds,
  } = timeouts;
  const timeoutGeneratedAfterXMs = timeoutGeneratedAfterXSeconds * 1000;
  const timeoutDroppedAfterYMs = timeoutDroppedAfterYSeconds * 1000;
  const gameTotalTimeInMs = gameTotalTimeInSeconds * 1000;

  console.log("abandoning tetris after generated timeout");
  const puzzlePieceGeneratedTimer = setTimeout(async () => {
    await abandonTetrisGame(_userAddress, _contestant, socket);

    console.log("abandoned tetris after generated timeout");
  }, timeoutGeneratedAfterXMs);

  console.log("abandoning tetris after dropped timeout");
  const puzzlePieceDroppedTimer = setTimeout(async () => {
    await abandonTetrisGame(_userAddress, _contestant, socket);

    console.log("abandoned tetris after dropped timeout");
  }, timeoutDroppedAfterYMs);

  const totalTetrisTimer = setTimeout(() => {
    console.log(_userAddress, _contestant, "Tetris 5 minutes Up - Completing");
    endTetris(startTetrisPayload, socket);
  }, gameTotalTimeInMs);

  const userClickIdentifier = `${_userAddress}-${_contestant}`;

  puzzlePieceGeneratedTimerMap.set(
    userClickIdentifier,
    puzzlePieceGeneratedTimer
  );

  puzzlePieceDroppedTimerMap.set(userClickIdentifier, puzzlePieceDroppedTimer);

  tetrisTotalGameTimerMap.set(userClickIdentifier, totalTetrisTimer);
};

const newPuzzlePieceGenerated = async ({
  userAddress,
  contestant,
}: SocketUserDetails) => {
  try {
    if (userAddress === undefined || contestant === undefined)
      throw "newPuzzlePieceGenerated user details undefined";
    getIsTetrisRunning(userAddress, contestant)
      .then((isTetrisRunning) => {
        if (!isTetrisRunning) {
          return;
        }

        const userClickIdentifier = `${userAddress}-${contestant}`;
        const { puzzleGeneratedTimer } = getUserTimers(userClickIdentifier);

        puzzleGeneratedTimer?.refresh();
      })
      .catch((e) =>
        console.error("error-newPuzzlePieceGenerated-getIsTetrisRunning:", e)
      );
  } catch (e) {
    console.error(e, "error-newPuzzlePieceGenerated ");
  }
};

const registerFourthPuzzleDrop = ({
  userAddress,
  contestant,
}: SocketUserDetails) => {
  try {
    if (userAddress === undefined || contestant === undefined)
      throw "registerFourthPuzzleDrop user details undefined";

    getIsTetrisRunning(userAddress, contestant)
      .then((isTetrisRunning) => {
        if (!isTetrisRunning) {
          return;
        }

        const userClickIdentifier = `${userAddress}-${contestant}`;
        const { puzzleDroppedTimer } = getUserTimers(userClickIdentifier);
        puzzleDroppedTimer?.refresh();
      })
      .catch((e) => console.error(e, "error-PuzzleDrop"));
  } catch (e) {
    console.error(e, "registerFifthPuzzleDrop");
  }
};

const tetrisPlayerScored = async (
  { userTetrisGameId, rowsCleared }: ScorePayload,
  userDetails: SocketUserDetails
) => {
  try {
    const contestant = userDetails.contestant;
    const userAddress = userDetails.userAddress;

    if (contestant === undefined || userAddress === undefined)
      throw "tetrisPlayerScored user details missing";

    createTetrisTableIfNotExists();

    const isTetrisRunning = await getIsTetrisRunning(userAddress, contestant);

    if (!isTetrisRunning) {
      return;
    }

    await addScoreTetrisGame(
      userAddress,
      contestant,
      userTetrisGameId,
      rowsCleared
    );
  } catch (e) {
    console.error(e, "error scoring tetris");
  }
};

const getUserTimers = (_userClickIdentifier: string) => {
  const puzzleGeneratedTimer =
    puzzlePieceGeneratedTimerMap.get(_userClickIdentifier);
  const puzzleDroppedTimer =
    puzzlePieceDroppedTimerMap.get(_userClickIdentifier);
  const tetrisTotalGameTimer =
    tetrisTotalGameTimerMap.get(_userClickIdentifier);
  const userDisconnectTimer = userDisconnectTimerMap.get(_userClickIdentifier);

  return {
    puzzleGeneratedTimer,
    puzzleDroppedTimer,
    tetrisTotalGameTimer,
    userDisconnectTimer,
  };
};

const clearTimers = (_userClickIdentifier: string) => {
  const {
    puzzleDroppedTimer,
    puzzleGeneratedTimer,
    tetrisTotalGameTimer,
    userDisconnectTimer,
  } = getUserTimers(_userClickIdentifier);
  clearTimeout(puzzleDroppedTimer);
  clearTimeout(puzzleGeneratedTimer);
  clearTimeout(tetrisTotalGameTimer);
  clearTimeout(userDisconnectTimer);

  puzzlePieceDroppedTimerMap.delete(_userClickIdentifier);
  puzzlePieceGeneratedTimerMap.delete(_userClickIdentifier);
  tetrisTotalGameTimerMap.delete(_userClickIdentifier);
  userDisconnectTimerMap.delete(_userClickIdentifier);
};

const puzzlePieceGeneratedTimerMap = new Map<string, NodeJS.Timeout>();
const puzzlePieceDroppedTimerMap = new Map<string, NodeJS.Timeout>();
const tetrisTotalGameTimerMap = new Map<string, NodeJS.Timeout>();
const TETRIS_GAMETIME_SECONDS = env_Vars.Game.TETRIS_GAMETIME_SECONDS;
