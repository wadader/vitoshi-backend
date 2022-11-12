import { rejects } from "assert";
import { NextFunction, Request, Response } from "express";
import { connection } from "../database/database";

type scoreAddedType = 40 | 100 | 300 | 1200;
enum scoreToAddEnum {
  oneRowCleared = 40,
  twoRowsCleared = 100,
  threeRowsCleared = 300,
  fourRowsCleared = 1200,
}
const addScoreFromRowsClearedGuard = (_: any): never => {
  throw new Error("Invalid Score");
};

export const startTetris = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const contestant = req.body.contestant;
    const userAddress = req.body.userAddress;

    console.log(userAddress, "Starting Tetris");

    createTetrisTableIfNotExists();

    const createdTetrisGameId = await createTetrisGame(userAddress, contestant);
    if (createdTetrisGameId !== undefined && createdTetrisGameId !== null) {
      setUserTetrisTimeOutTimer(15, userAddress, contestant);
      res.status(201).json({ status: true, createdTetrisGameId });
    }
  } catch (e) {
    console.log(e, "error starting tetris");
    res.status(500).json({ error: e });
  }
};

export const tetrisPlayerScored = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const contestant = req.body.contestant;
    const userAddress = req.body.userAddress;
    const userTetrisGameId = req.body.userTetrisGameId;
    const rowsCleared = req.body.rowsCleared;

    createTetrisTableIfNotExists();

    const isTetrisRunning = await getIsTetrisRunning(userAddress, contestant);

    if (!isTetrisRunning) {
      res.status(400).json({ status: false, message: "tetris game ended" });
      return;
    }
    await addScoreTetrisGame(
      userAddress,
      contestant,
      userTetrisGameId,
      rowsCleared
    );

    const userClickIdentifier = `${userAddress}-${contestant}`;

    res.status(200).json({ status: true });

    const userTimeoutTimer = getUserTimer(userClickIdentifier);
    userTimeoutTimer?.refresh();
  } catch (e) {
    console.log(e, "error scoring tetris");
    res.status(500).json({ error: e });
  }
};

export const getTetrisScoreEndpoint = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    createTetrisTableIfNotExists();
    const userAddress = req.query.userAddress;
    const contestant = req.query.contestant;

    if (userAddress && contestant !== undefined && contestant !== null) {
      const tetrisGameScore = await getTetrisGameScore(
        String(userAddress),
        Number(contestant)
      );

      const TOTAL_SCORE = tetrisGameScore?.total_score;

      res.status(200).json({ score: TOTAL_SCORE });
    }
  } catch (e) {
    console.log(e, "error");
    res.status(500).json({});
  }
};

export const endTetris = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const contestant = req.body.contestant;
    const user_address = req.body.userAddress;

    console.log(user_address, "Ending Tetris");

    const playTime = await completeTetrisGameThenGetPlayTime(
      user_address,
      contestant
    );

    if (playTime !== undefined) {
      res.status(200).json({ status: true, playTime });
    } else {
      res.status(400).json({ status: false, message: "Tetris already ended" });
    }
  } catch (e) {
    console.log(e, req.body, "req.body - error ending tetris");
  }
};

// const abandonTetrisIfTimedOut = async (_userClickIdentifier: string) => {
//   const hasUserTimedOut = hasUserTimedOutMap.get(_userClickIdentifier);
//   if (hasUserTimedOut === true) {
//     abandonTetrisGame;
//   }
// };

const abandonTetrisGame = async (_userAddress: string, _contestant: number) => {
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
    // hasUserTimedOutMap.delete(userClickIdentifier);
    return true;
  } else {
    return false;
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

const createTetrisGame = async (user_address: string, contestant: number) => {
  const tetrisGameStartValues = {
    user_address,
    contestant,
    is_tetris_running: true,
    times_scored: 0,
    total_score: 0,
    start_time: Date.now(),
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
  return createdTetrisGameId;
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

const getTetrisGameScore = async (
  _userAddress: string,
  _contestant: number
) => {
  const getTetrisGameScorePromise = new Promise<[{ total_score: number }]>(
    function (resolve, reject) {
      const getTetrisGameScoreQuery =
        "SELECT total_score FROM tetris WHERE user_address = ? AND contestant = ?";

      connection.query(
        getTetrisGameScoreQuery,
        [_userAddress, _contestant],
        function (err, result) {
          if (err) {
            console.log(err, "getTetrisGameScore err");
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
      total_score INT NOT NULL,
      start_time BIGINT NOT NULL,
      end_time BIGINT,
      play_time BIGINT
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

  const getTetrisGameStartTimePromise = new Promise<[{ start_time: number }]>(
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

  console.log(startTimeResponse, "startTimeResponse");

  const TetrisStartTime = startTimeResponse[0].start_time;

  const endTime = Date.now();
  const playTime = endTime - TetrisStartTime;

  const completeTetrisGamePromise = new Promise<void>(function (
    resolve,
    reject
  ) {
    const completeGameQuery =
      "UPDATE tetris SET is_tetris_running = false, end_time = ?, play_time = ? WHERE user_address = ? AND contestant=?";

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
};

// const hasUserTimedOutMap = new Map<string, boolean>();
const userTimeoutTimerIdMap = new Map<string, NodeJS.Timeout>();

const setUserTetrisTimeOutTimer = async (
  xSeconds: number,
  _userAddress: string,
  _contestant: number
) => {
  xSeconds = xSeconds * 1000;

  const userTimer = setTimeout(async () => {
    console.log("abandoning tetris after timeout");

    await abandonTetrisGame(_userAddress, _contestant);

    console.log("abandoned tetris");
  }, xSeconds);

  const userClickIdentifier = `${_userAddress}-${_contestant}`;

  userTimeoutTimerIdMap.set(userClickIdentifier, userTimer);
};

const getUserTimer = (_userClickIdentifier: string) => {
  const userTimeoutTimer = userTimeoutTimerIdMap.get(_userClickIdentifier);
  return userTimeoutTimer;
};
