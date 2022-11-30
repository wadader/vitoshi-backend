import { NextFunction, Request, Response } from "express";
import { connection } from "../database/database";

export const handleStartPairs = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const contestant = req.body.contestant;
    const userAddress = req.body.userAddress;

    const pairsGameScore = await getPairsGameScore(contestant);

    if (pairsGameScore?.playTime) {
      res
        .status(400)
        .json({ status: false, message: "contestant already played pairs" });
    }

    const startPairsResult = await startPairs(userAddress, contestant);
    if (startPairsResult.status) {
      res.status(200).json(startPairsResult);
    } else {
      res.status(400).json({ startPairsResult });
    }
  } catch (e) {
    res.status(500).json({ status: false, error: true });
  }
};

const startPairs = async (_userAddress: string, _contestant: number) => {
  try {
    createPairsTableIfNotExists();

    const createdPairsGameId = await createPairsGame(_userAddress, _contestant);
    if (createdPairsGameId !== undefined && createdPairsGameId !== null) {
      return { status: true, createdPairsGameId };
    } else throw "createdGameIdNullish";
  } catch (e) {
    console.log(e, "error starting pairs");
    return { status: false, error: e };
  }
};

export const handleClickZone = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const zoneClicked = req.body.zoneClicked;
    const userPairsGameId = req.body.userPairsGameId;

    const userAddress = req.body.userAddress;
    const contestant = req.body.contestant;

    const userClickIdentifier = `${userAddress}-${contestant}`;
    const isUserClickProcessing =
      isUserClickProcessingMap.get(userClickIdentifier);
    if (isUserClickProcessing) {
      res.status(400).json({
        status: false,
        message: "already processing click",
      });
      return;
    } else {
      isUserClickProcessingMap.set(userClickIdentifier, true);
    }

    const { lastZoneClicked, isPairsRunning } = await validatePairRequest(
      userAddress,
      contestant
    );

    if (!isPairsRunning) {
      isUserClickProcessingMap.set(userClickIdentifier, false);
      res.status(400).json({ status: false, message: "no game in progress" });
      return;
    }

    const numberOfCardsCurrentlyRevealed = await getCardsCurrentlyRevealed(
      userAddress,
      contestant
    );

    if (
      numberOfCardsCurrentlyRevealed === 1 &&
      lastZoneClicked === zoneClicked
    ) {
      res.status(400).json({
        status: false,
        message: "zone clicked same as last zone clicked",
      });
      isUserClickProcessingMap.set(userClickIdentifier, false);
      return;
    } else {
      const clickedZoneDetails = await getZoneClickObj(
        userPairsGameId,
        zoneClicked
      );

      const isZoneAlreadyPaired = clickedZoneDetails.is_grid_zone_paired;

      if (isZoneAlreadyPaired) {
        res
          .status(400)
          .json({ status: "false", message: "zone already paired" });
        isUserClickProcessingMap.set(userClickIdentifier, false);
        return;
      } else {
        const clickedCardPairNumber = clickedZoneDetails.grid_pair_number;

        updateLastZoneClicked(zoneClicked, userAddress, contestant);

        incrementTimesClicked(userAddress, contestant);

        const pairsGameScore = await getPairsGameScore(contestant);

        const timesClicked = pairsGameScore?.timesClicked;
        if (timesClicked) {
          const lastCardPairNumber = await getLastCardPairNumber(
            userAddress,
            contestant
          );

          if (numberOfCardsCurrentlyRevealed === 1) {
            handleClickWhenOneCardRevealed(
              lastCardPairNumber,
              clickedCardPairNumber,
              userAddress,
              contestant,
              userPairsGameId,
              userClickIdentifier,
              timesClicked,
              lastZoneClicked,
              numberOfCardsCurrentlyRevealed,
              res
            );
          }

          if (numberOfCardsCurrentlyRevealed === 0) {
            handleClickWhenNoCardRevealed(
              userAddress,
              contestant,
              clickedCardPairNumber,
              timesClicked,
              userClickIdentifier,
              res
            );
          }
        }
      }
    }
  } catch (e) {
    console.log(e, "error getting clicked card");
    res.status(500).json({ error: e });
  }
};

export const getPairsScoreEndpoint = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    createPairsTableIfNotExists();
    const userAddress = req.query.userAddress;
    const contestant = req.query.contestant;

    if (userAddress && contestant !== undefined && contestant !== null) {
      const pairsGameScore = await getPairsGameScore(Number(contestant));

      const timesClicked = pairsGameScore?.timesClicked;
      const playTime = pairsGameScore?.playTime;
      res.status(200).json({ timesClicked, playTime });
    }
  } catch (e) {
    console.log(e, "error");
    res.status(500).json({});
  }
};

export const abandonGameEndpoint = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("attempting abandon game");

    const userAddress = req.body.userAddress;
    const contestant = req.body.contestant;

    if (userAddress && contestant !== undefined && contestant !== null) {
      const abandonGameSuccess = await abandonPairsGame(
        userAddress,
        contestant
      );
      if (abandonGameSuccess)
        res.status(200).json({ status: true, message: "pairs abandoned" });
      else
        res
          .status(400)
          .json({ status: false, message: "could not abandon pairs" });
    }
  } catch (e) {
    console.log(e, "error");
    res.status(500).json({});
  }
};

const getPairsGameScore = async (_contestant: number) => {
  const getPairsGameScorePromise = new Promise<
    [{ timesClicked: number; playTime: number }]
  >(function (resolve, reject) {
    const getPairsGameScoreQuery = `SELECT
        timesClicked, playTime
      FROM
        pairs
      WHERE
        contestant = ?`;

    connection.query(
      getPairsGameScoreQuery,
      [_contestant],
      function (err, result) {
        if (err) {
          console.log(err, "getPairsGameScore err");
          reject(err);
        }
        if (result) {
          resolve(result);
        }
      }
    );
  });

  const pairsGameScore = await getPairsGameScorePromise;
  if (pairsGameScore.length) return pairsGameScore[0];
  else return;
};

const createPairsTableIfNotExists = () => {
  const createPairsTableQuery = `CREATE TABLE IF NOT EXISTS pairs (
    pairs_game_id INT AUTO_INCREMENT PRIMARY KEY, 
    userAddress VARCHAR(255) NOT NULL, 
    contestant INT NOT NULL,
    isPairsRunning BOOLEAN,
    timesClicked INT,
    startTime BIGINT NOT NULL,
    endTime BIGINT,
    playTime BIGINT,
    pairsCompleted INT,
    lastZoneClicked INT,
    cardsCurrentlyRevealed INT,
    lastCardPairNumberRevealed INT
        )`;

  connection.query(createPairsTableQuery, function (err, result) {
    if (err) {
      console.log(err, "error creating pairs table");
    }
  });
};

const createPairsGridTableIfNotExists = async () => {
  let createPairsGridTablePromise = new Promise<void>(function (
    resolve,
    reject
  ) {
    const createPairsGridTableQuery = `CREATE TABLE IF NOT EXISTS pairs_grid (
    pairs_grid_id INT AUTO_INCREMENT PRIMARY KEY,
    grid_zone_number INT NOT NULL,
    is_grid_zone_paired BOOLEAN NOT NULL DEFAULT FALSE,
    grid_pair_number INT NOT NULL, 
    pairs_game_id INT NOT NULL,
    FOREIGN KEY (pairs_game_id) REFERENCES pairs (pairs_game_id)
    )`;

    connection.query(createPairsGridTableQuery, function (err, result) {
      if (err) {
        console.log(err, "error creating pairs_grid table");
        reject(err);
      }
      if (result) {
      }
      console.log(result, "pairs_grid table Created");
      resolve(result);
    });
  });
  await createPairsGridTablePromise;
};

const populatePairsGrid = async (pairs_game_id: number) => {
  const generatedPairs = generateRandomPairs();
  let pairsGameGridValsArr: [number, number, number][] = [];

  for (let i = 0; i < generatedPairs.length; i++) {
    const gameGridItem: [number, number, number] = [
      i,
      generatedPairs[i],
      pairs_game_id,
    ];
    pairsGameGridValsArr[i] = gameGridItem;
  }

  const populatePairsGridQuery =
    "INSERT INTO pairs_grid (grid_zone_number, grid_pair_number, pairs_game_id) VALUES ?";

  connection.query(
    populatePairsGridQuery,
    [pairsGameGridValsArr],
    function (err, result) {
      if (err) {
        console.log(err, "error populating pairs grid");
      } else {
        // console.log(result, "result populating pairs grid");
      }
    }
  );
};

const createPairsGame = async (userAddress: string, contestant: number) => {
  const pairsGameValue = {
    userAddress,
    contestant,
    isPairsRunning: true,
    timesClicked: 0,
    pairsCompleted: 0,
    cardsCurrentlyRevealed: 0,
    startTime: Date.now(),
  };

  await createPairsGridTableIfNotExists();

  const createPairsGameQuery = "INSERT INTO pairs SET ?";

  let getCreatedPairsGameIdPromise = new Promise<number>(function (
    resolve,
    reject
  ) {
    connection.query(
      createPairsGameQuery,
      pairsGameValue,
      function (error, results, fields) {
        if (error) return reject(error);
        if (results) {
          const createdPairsGameId = results.insertId;
          populatePairsGrid(createdPairsGameId);
          resolve(results.insertId);
        }
      }
    );
  });

  let createdPairsGameId = await getCreatedPairsGameIdPromise;
  return createdPairsGameId;
};

const generateRandomPairs = () => {
  const pairsArr = [
    1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10,
  ];

  let pairs: number[] = [];

  for (let i = 0; i < 20; i++) {
    let nextRandomCardArr = pairsArr.splice(
      Math.floor(pairsArr.length * Math.random()),
      1
    );
    pairs.push(nextRandomCardArr[0]);
  }

  return pairs;
};

const updateLastZoneClicked = async (
  _zoneClicked: number,
  _userAddress: string,
  _contestant: number
) => {
  const updateLastClickedPromise = new Promise(function (resolve, reject) {
    let updateLastClickedQuery =
      "UPDATE pairs SET lastZoneClicked = ? WHERE userAddress = ? AND contestant=?";

    connection.query(
      updateLastClickedQuery,
      [_zoneClicked, _userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await updateLastClickedPromise;
};

const getLastCardPairNumber = async (
  _userAddress: number,
  _contestant: number
) => {
  const getLastCardPairNumberPromise = new Promise<[any]>(function (
    resolve,
    reject
  ) {
    let getLastCardPairNumberQuery =
      "SELECT lastCardPairNumberRevealed FROM pairs WHERE userAddress = ? AND contestant = ?";

    connection.query(
      getLastCardPairNumberQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  const getLastCardPairNumberResponse = await getLastCardPairNumberPromise;

  const lastCardPairNumber =
    getLastCardPairNumberResponse[0].lastCardPairNumberRevealed;

  return lastCardPairNumber;
};

const updateLastPairNumberRevealed = async (
  _cardPairNumber: number | null,
  _userAddress: string,
  _contestant: number
) => {
  const updateLastCardPairRevealedPromise = new Promise(function (
    resolve,
    reject
  ) {
    let updateLastCardPairRevealedQuery =
      "UPDATE pairs SET lastCardPairNumberRevealed = ? WHERE userAddress = ? AND contestant=?";

    connection.query(
      updateLastCardPairRevealedQuery,
      [_cardPairNumber, _userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await updateLastCardPairRevealedPromise;
};

const validatePairRequest = async (
  _userAddress: string,
  _contestant: number
) => {
  const getPairsStatusPromise = new Promise<
    [{ lastZoneClicked: number; isPairsRunning: boolean }]
  >(function (resolve, reject) {
    let getPairsStatusQuery =
      "SELECT lastZoneClicked,isPairsRunning from pairs WHERE userAddress = ? AND contestant=?";

    connection.query(
      getPairsStatusQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  const getPairStatusResponse = await getPairsStatusPromise;

  const lastZoneClicked = getPairStatusResponse[0].lastZoneClicked;
  const isPairsRunning = getPairStatusResponse[0].isPairsRunning;

  return { lastZoneClicked, isPairsRunning };
};

const incrementTimesClicked = async (
  _userAddress: string,
  _contestant: number
) => {
  const incrementTimesClickedPromise = new Promise(function (resolve, reject) {
    let incrementTimesClickedQuery =
      "UPDATE pairs SET timesClicked = timesClicked + 1 WHERE userAddress = ? AND contestant=?";

    connection.query(
      incrementTimesClickedQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await incrementTimesClickedPromise;
};

const getZoneClickObj = async (
  _userPairsGameId: number,
  _zoneClicked: number
) => {
  const getZoneClickedObjectPromise = new Promise<
    [{ grid_pair_number: number; is_grid_zone_paired: boolean }]
  >(function (resolve, reject) {
    let getCardAtZoneClickedQuery =
      "SELECT grid_pair_number,is_grid_zone_paired FROM pairs_grid WHERE pairs_game_id = ? AND grid_zone_number = ?";

    connection.query(
      getCardAtZoneClickedQuery,
      [_userPairsGameId, _zoneClicked],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  const getZoneClickedObjectResponse = await getZoneClickedObjectPromise;

  const clickedResponseObj = getZoneClickedObjectResponse[0];

  return clickedResponseObj;
};

const incrementPairsCompleted = async (
  _userAddress: string,
  _contestant: number,
  _userPairsGameId: number
) => {
  const incrementPairsCompletedPromise = new Promise(function (
    resolve,
    reject
  ) {
    let incrementPairsCompletedQuery =
      "UPDATE pairs,pairs_grid SET pairs.pairsCompleted = pairs.pairsCompleted + 1 WHERE pairs.userAddress = ? AND pairs.contestant=? AND pairs_grid.pairs_game_id = ?";

    connection.query(
      incrementPairsCompletedQuery,
      [_userAddress, _contestant, _userPairsGameId],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await incrementPairsCompletedPromise;
};

const getPairsCompleted = async (_userAddress: string, _contestant: number) => {
  const getPairsCompletedPromise = new Promise<[{ pairsCompleted: number }]>(
    function (resolve, reject) {
      let getPairsCompletedQuery =
        "SELECT pairsCompleted FROM pairs WHERE userAddress = ? AND contestant=?";

      connection.query(
        getPairsCompletedQuery,
        [_userAddress, _contestant],
        function (error, results, fields) {
          if (error) reject(error);
          resolve(results);
        }
      );
    }
  );

  const getPairsCompletedResponse = await getPairsCompletedPromise;
  console.log(
    getPairsCompletedResponse[0].pairsCompleted,
    "getPairsCompletedResponse"
  );
  return getPairsCompletedResponse[0].pairsCompleted;
};

const getCardsCurrentlyRevealed = async (
  _userAddress: string,
  _contestant: number
) => {
  const getCardsCurrentlyRevealedPromise = new Promise<
    [{ cardsCurrentlyRevealed: number }]
  >(function (resolve, reject) {
    const getCardsRevealedQuery =
      "SELECT cardsCurrentlyRevealed FROM pairs WHERE userAddress = ? AND contestant=?";

    connection.query(
      getCardsRevealedQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  const cardsCurrentlyRevealedResponse = await getCardsCurrentlyRevealedPromise;
  const cardsCurrentlyRevealed =
    cardsCurrentlyRevealedResponse[0].cardsCurrentlyRevealed;
  return cardsCurrentlyRevealed;
};

const incrementCardsRevealed = async (
  _userAddress: string,
  _contestant: number
) => {
  const incrementCardsCurrentlyRevealedPromise = new Promise<[any]>(function (
    resolve,
    reject
  ) {
    const incrementCardRevealedQuery =
      "UPDATE pairs SET cardsCurrentlyRevealed = cardsCurrentlyRevealed + 1 WHERE userAddress = ? AND contestant=?";

    connection.query(
      incrementCardRevealedQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await incrementCardsCurrentlyRevealedPromise;
};

const resetNumberOfCardsRevealed = async (
  _userAddress: string,
  _contestant: number
) => {
  const resetCardsRevealedPromise = new Promise<void>(function (
    resolve,
    reject
  ) {
    const resetCardsRevealedQuery =
      "UPDATE pairs SET cardsCurrentlyRevealed = 0 WHERE userAddress = ? AND contestant=?";

    connection.query(
      resetCardsRevealedQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await resetCardsRevealedPromise;
};

const completePairsThenGetPlayTime = async (
  _userAddress: string,
  _contestant: number,
  _userClickIdentifier: string
) => {
  const getGameStartTimePromise = new Promise<[{ startTime: number }]>(
    function (resolve, reject) {
      const getStartTimeQuery =
        "SELECT startTime FROM pairs WHERE userAddress = ? AND contestant=?";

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

  const startTimeResponse = await getGameStartTimePromise;

  const startTime = startTimeResponse[0].startTime;

  const endTime = Date.now();
  const playTime = endTime - startTime;

  const completeGamePromise = new Promise<void>(function (resolve, reject) {
    const completeGameQuery =
      "UPDATE pairs SET isPairsRunning = false, endTime =?, playTime =? WHERE userAddress = ? AND contestant=?";

    connection.query(
      completeGameQuery,
      [endTime, playTime, _userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await completeGamePromise;
  isUserClickProcessingMap.delete(_userClickIdentifier);
  return playTime;
};

const abandonPairsGame = async (_userAddress: string, _contestant: number) => {
  const getPairsRunningPromise = new Promise<[{ isPairsRunning: boolean }]>(
    function (resolve, reject) {
      let getPairsRunningQuery =
        "SELECT isPairsRunning from pairs WHERE userAddress = ? AND contestant=?";

      connection.query(
        getPairsRunningQuery,
        [_userAddress, _contestant],
        function (error, results, fields) {
          if (error) reject(error);
          resolve(results);
        }
      );
    }
  );

  const isPairsRunningResponse = await getPairsRunningPromise;
  const isPairsRunning = isPairsRunningResponse[0].isPairsRunning;

  if (isPairsRunning) {
    const abandonGamePromise = new Promise<void>(function (resolve, reject) {
      const abandoneGameQuery =
        "UPDATE pairs SET isPairsRunning = false, endTime = NULL, playTime = NULL,timesClicked = NULL WHERE userAddress = ? AND contestant=?";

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
    const userClickIdentifier = `${_userAddress}-${_contestant}`;
    isUserClickProcessingMap.delete(userClickIdentifier);
    return true;
  } else {
    return false;
  }
};

const handleClickWhenOneCardRevealed = async (
  lastCardPairNumber: number,
  clickedCardPairNumber: number,
  userAddress: string,
  contestant: number,
  userPairsGameId: number,
  userClickIdentifier: string,
  timesClicked: number,
  lastZoneClicked: number,
  numberOfCardsCurrentlyRevealed: number,
  res: Response
) => {
  interface pairMadeResponseI {
    cardPairNumber: number;
    timesClicked: number;
    isGameComplete: boolean;
    cardsRevealed: 0;
    lastZoneClicked: number;
    isPairMade?: boolean;
    playTime?: number;
  }

  const responseObject: pairMadeResponseI = {
    cardPairNumber: clickedCardPairNumber,
    timesClicked,
    isGameComplete: false,
    cardsRevealed: 0,
    lastZoneClicked: lastZoneClicked,
  };

  if (lastCardPairNumber === clickedCardPairNumber) {
    await incrementPairsCompleted(userAddress, contestant, userPairsGameId);
    responseObject.isPairMade = true;
    const pairsCompleted = await getPairsCompleted(userAddress, contestant);
    if (pairsCompleted === 10) {
      let playTime = await completePairsThenGetPlayTime(
        userAddress,
        contestant,
        userClickIdentifier
      );
      responseObject.playTime = playTime;
      responseObject.isGameComplete = true;
    }
  }
  updateLastPairNumberRevealed(null, userAddress, contestant);
  await resetNumberOfCardsRevealed(userAddress, contestant);

  let waitTime;
  if (numberOfCardsCurrentlyRevealed === 0) {
    waitTime = 100;
  } else {
    waitTime = 1500;
  }

  setTimeout(() => {
    isUserClickProcessingMap.set(userClickIdentifier, false);
  }, waitTime);
  res.status(200).json(responseObject);
};

const handleClickWhenNoCardRevealed = async (
  userAddress: string,
  contestant: number,
  clickedCardPairNumber: number,
  timesClicked: number,
  userClickIdentifier: string,
  res: Response
) => {
  await incrementCardsRevealed(userAddress, contestant);

  updateLastPairNumberRevealed(clickedCardPairNumber, userAddress, contestant);
  res.status(200).json({
    cardPairNumber: clickedCardPairNumber,
    timesClicked,
    isGameComplete: false,
    cardsRevealed: 1,
  });
  isUserClickProcessingMap.set(userClickIdentifier, false);
};

const isUserClickProcessingMap = new Map<string, boolean>();
