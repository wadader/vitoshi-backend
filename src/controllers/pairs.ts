import { NextFunction, Request, Response } from "express";
import { connection } from "../database/database";

export const startPairs = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const contestant = req.body.contestant;
    const userAddress = req.body.userAddress;

    console.log("Starting Pairs");

    createPairsTableIfNotExists();

    const createdPairsGameId = await createPairsGame(userAddress, contestant);
    if (createdPairsGameId) res.json({ status: true, createdPairsGameId });
  } catch (e) {
    console.log(e, "error starting pairs");
    res.status(500).json({ error: e });
  }
};

export const clickZone = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const zoneClicked = req.body.zoneClicked;
    const userPairsGameId = req.body.userPairsGameId;

    const userAddress = req.body.userAddress;
    const contestant = req.body.contestant;

    console.log(userPairsGameId, "- userPairsGameId");
    console.log(zoneClicked, "- zoneClicked");

    const { lastZoneClicked, isPairsRunning } = await validatePairRequest(
      userAddress,
      contestant
    );

    if (!isPairsRunning) {
      res.status(400).json({ status: false, message: "no game in progress" });
      return;
    }

    if (lastZoneClicked === zoneClicked) {
      res.status(400).json({
        status: false,
        message: "zone clicked same as last zone clicked",
      });
      return;
    } else {
      updateLastZoneClicked(zoneClicked, userAddress, contestant);

      incrementTimesClicked(userAddress, contestant);

      const cardPairNumber = await getClickedCardNumber(
        userPairsGameId,
        zoneClicked
      );

      updateLastCardPairRevealed(cardPairNumber, userAddress, contestant);

      res.json({
        cardPairNumber,
      });
    }
  } catch (e) {
    console.log(e, "error getting clicked card");
    res.status(500).json({ error: e });
  }
};

export const getPairsGameScore = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    createPairsTableIfNotExists();
    const userAddress = req.query.userAddress;
    const contestant = req.query.contestant;

    const getPairsGameScoreQuery =
      "SELECT timesClicked FROM pairs WHERE userAddress = ? AND contestant = ?";

    connection.query(
      getPairsGameScoreQuery,
      [userAddress, contestant],
      function (err, result) {
        if (err) {
          console.log(err, "getPairsGameScore err");
          res.status(500).json({ err });
        }
        if (result) {
          res.json(result[0]);
        }
      }
    );
  } catch (e) {
    console.log(e, "error");
  }
};

const createPairsTableIfNotExists = () => {
  const createPairsTableQuery = `CREATE TABLE IF NOT EXISTS pairs (
    pairs_game_id INT AUTO_INCREMENT PRIMARY KEY, 
    userAddress VARCHAR(255) NOT NULL, 
    contestant INT NOT NULL,
    isPairsRunning BOOLEAN,
    timesClicked INT,
    playTime INT,
    pairsCompleted INT,
    lastZoneClicked INT,
    lastCardPairNumberRevealed INT
        )`;

  connection.query(createPairsTableQuery, function (err, result) {
    if (err) {
      console.log(err, "error creating pairs table");
    }
  });
};

const createPairsGridTableIfNotExists = () => {
  const createPairsGridTableQuery = `CREATE TABLE IF NOT EXISTS pairs_grid (
    pairs_grid_id INT AUTO_INCREMENT PRIMARY KEY,
    grid_item_number INT NOT NULL,
    grid_pair_number INT NOT NULL, 
    pairs_game_id INT NOT NULL,
    FOREIGN KEY (pairs_game_id) REFERENCES pairs (pairs_game_id)
    )`;

  connection.query(createPairsGridTableQuery, function (err, result) {
    if (err) {
      console.log(err, "error creating pairs_grid table");
    }
    if (result) console.log(result, "pairs_grid table Created");
  });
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
    "INSERT INTO pairs_grid (grid_item_number, grid_pair_number, pairs_game_id) VALUES ?";

  connection.query(
    populatePairsGridQuery,
    [pairsGameGridValsArr],
    function (err, result) {
      if (err) {
        console.log(err, "error populating pairs grid");
      } else {
        console.log(result, "result populating pairs grid");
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
  };

  const createPairsGameQuery = "INSERT INTO pairs SET ?";

  let getCreatedPairsGameIdPromise = new Promise(function (resolve, reject) {
    const createdPairsGameResponse = connection.query(
      createPairsGameQuery,
      pairsGameValue,
      function (error, results, fields) {
        if (error) return reject(error);
        if (results) {
          createPairsGridTableIfNotExists();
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

  const updateLastClickedResponse = await updateLastClickedPromise;
};

const updateLastCardPairRevealed = async (
  _cardPairNumber: number,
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

  const updateLastCardPairRevealedResponse =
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

  const incrementTimesClickedResponse = await incrementTimesClickedPromise;
};

const getClickedCardNumber = async (
  _userPairsGameId: number,
  _zoneClicked: number
) => {
  const getClickedCardNumberPromise = new Promise<
    [{ grid_pair_number: number }]
  >(function (resolve, reject) {
    let getCardAtZoneClickedQuery =
      "SELECT grid_pair_number FROM pairs_grid WHERE pairs_game_id = ? AND grid_item_number = ?";

    connection.query(
      getCardAtZoneClickedQuery,
      [_userPairsGameId, _zoneClicked],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  const getClickedCardNumberResponse = await getClickedCardNumberPromise;

  const clickedCardNumber = getClickedCardNumberResponse[0].grid_pair_number;

  return clickedCardNumber;
};

const incrementPairsCompleted = async (
  _userAddress: string,
  _contestant: number
) => {
  const incrementPairsCompletedPromise = new Promise(function (
    resolve,
    reject
  ) {
    let incrementPairsCompletedQuery =
      "UPDATE pairs SET pairsCompleted = pairsCompleted + 1 WHERE userAddress = ? AND contestant=?";

    connection.query(
      incrementPairsCompletedQuery,
      [_userAddress, _contestant],
      function (error, results, fields) {
        if (error) reject(error);
        resolve(results);
      }
    );
  });

  await incrementPairsCompletedPromise;
};

const getPairsCompleted = async (_userAddress: string, _contestant: number) => {
  const getPairsCompletedPromise = new Promise(function (resolve, reject) {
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
  });

  const getPairsCompletedResponse = await getPairsCompletedPromise;
  console.log(getPairsCompletedResponse);
  return getPairsCompletedResponse;
};
