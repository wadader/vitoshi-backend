import { Wallet, ethers } from "ethers";
import { GAME_LOCK, JOIN_PLAYER_NUMBER, NUMBER_OF_PLAYERS } from "./consts";
import { GameLock_contract, GameLock_contract__factory } from "../../contracts";
import { env_Vars, error500Message } from "../../config/config";
import { drizzleDb } from "../../database/database";
import {
  CreateGameRequestResponse,
  DetailsForWinner,
  GameDetails,
  GameType,
  HeadToHeadDetails,
  JoinGameRequestResponse,
  MatchingGamesArr,
  PlayerType,
  ValidationResults,
  WinnerObj,
  WinStatus,
  isCreateGameRequestBody,
  isGameType,
  isHash,
  isHeadToHeadPlayRequest,
  isHeadToHeadReqBody,
  isJoinGameRequestBody,
  isWalletAddress,
  WalletAddress,
  ValidatedQueryParams,
} from "../../types/headToHead";
import { NextFunction, Request, Response } from "express";

import {
  addCreatedGameToRequest,
  getCreateGameRequestByCreationHash,
  getCreatedGame_Id_By_gameId,
  getJoinedGame_Id_By_gameId,
  insertCreateGameRequestAndGetIdentifier,
  getCreatedGameWithHash,
  insert_JoinGameRequestAndGetIdentifier,
  getCreatedAndJoined_ID_By_GameID,
  areAllPlayersReady,
  getGameIdentifiers,
  getGameReqById,
  getIsPlayerReady,
  getCreateGameRequest__ID_By_GameId as getCreateGameRequestID_By_GameId,
  getGameReqBy_GameId,
  getGameTypeFromGameId,
  getGamesAwaitingJoiner,
} from "../../model/headToHead/gameRequest";

import { headToHeadIo } from "../../app";
import { HeadToHeadPlayer } from "../../types/headToHead_socket";
import { gameLockAbiWithErc721 } from "../../artifacts/abi";
import { getHeadToHeadPlayer } from "./socket";

import {
  // getCreateGameRequest__ID_From_GameId,
  getWalletFromRequestsTable,
  readyPlayer,
} from "../../model/headToHead/gameRequest";
import {
  createGameRequests,
  createdGames,
  headToHead,
  higherNumbers,
  joinGameRequests,
  joinedGames,
  winners,
  wordles,
} from "../../drizzle/schema/schema";

import { eq } from "drizzle-orm";
import {
  createGamePairAndReturnDetails,
  fetchHeadToHeadDetails,
  getMatchingHeadToHeadGames,
  getGamePKFromDB,
  completeGameAndGetWinner,
} from "../../model/headToHead/headToHead";
import { isHigherNumberScoreObject } from "../../types/higherNumber";
import {
  playHigherNumber,
  validateHigherNumber,
} from "../games/higherNumber/higherNumber";
import { WordleGameStatus, isAttemptWordleObj } from "../../types/wordle";
import { playWord, validateWordle } from "../games/wordle";
import { wordle } from "../../model/init";

class GameLock {
  constructor() {
    console.log("Constructing GameLock: This message should only appear once");

    const provider = new ethers.providers.JsonRpcProvider(
      env_Vars.Alchemy.ALCHEMY_SEPOLIA_URL,
      GAME_LOCK.SEPOLIA.networkId
    );

    this.gameLockContract = GameLock_contract__factory.connect(
      GAME_LOCK.SEPOLIA.address,
      provider
    );

    this.provider = provider;

    this.gameLockContract.on(
      this.gameLockContract.filters["gameCreated"](),
      async (_gameId, _creator, gameCreatedEvent) => {
        try {
          const txHash = gameCreatedEvent.transactionHash;

          if (!isHash(txHash)) {
            console.error("tx hash of created game is invalid:", txHash);
            return;
          }

          const gameId = _gameId.toNumber();

          const createdGameOnBlockchain = await this.gameLockContract.Games(
            gameId
          );

          await drizzleDb.insert(createdGames).values({
            hash: gameCreatedEvent.transactionHash,
            creatorWallet: _creator,
            creatorNftContract:
              createdGameOnBlockchain.creatorStake.nft_contract,
            joinerNftContract: createdGameOnBlockchain.joinerStake.nft_contract,
            creatorNftId:
              createdGameOnBlockchain.creatorStake.nft_id.toNumber(),
            gameId: gameId,
          });

          const gameReq = await getCreateGameRequestByCreationHash(txHash);

          console.log("sc-gameCreated-createGameReq:", gameReq);

          if (gameReq === undefined) return;

          const createdGame_ID = await getCreatedGame_Id_By_gameId(gameId);

          if (createdGame_ID === undefined)
            throw "game should have been created by now, but hasn't";

          await addCreatedGameToRequest(txHash, createdGame_ID);

          if (
            isWalletAddress(_creator) &&
            isWalletAddress(
              createdGameOnBlockchain.creatorStake.nft_contract
            ) &&
            isWalletAddress(createdGameOnBlockchain.joinerStake.nft_contract)
          ) {
            let creator: HeadToHeadPlayer = {
              address: _creator,
              nftContract: createdGameOnBlockchain.creatorStake.nft_contract,
              nftId: createdGameOnBlockchain.creatorStake.nft_id.toNumber(),
            };

            let joinerContract = {
              nftContract: createdGameOnBlockchain.joinerStake.nft_contract,
            };

            headToHeadIo.io
              .to(gameReq.createGameIdentifier)
              .emit(
                "headToHead:request:createGame-confirmedOnSmartContract",
                gameId,
                creator,
                joinerContract
              );
          }
        } catch (e) {
          console.error("gameCreated emitted from SC- error", e);
        }
      }
    );

    this.gameLockContract.on(
      this.gameLockContract.filters["gameJoined"](),
      async (_gameId, _joiner, gameJoinedEvent) => {
        try {
          const txHash = gameJoinedEvent.transactionHash;

          if (!isHash(txHash)) {
            console.error("tx hash of joined game is invalid:", txHash);
            return;
          }

          if (!isWalletAddress(_joiner)) {
            console.error("joiner wallet address is invalid:", _joiner);
            return;
          }

          const gameId = _gameId.toNumber();
          const joinedGame = await this.gameLockContract.Games(gameId);

          //in a flexible system, this woild be coming from the smart contraact emit
          const PLAYER_NUMBER_FOR_THIS_JOINER = JOIN_PLAYER_NUMBER;

          await drizzleDb.insert(joinedGames).values({
            hash: txHash,
            joinerWallet: _joiner,
            gameId: gameId,
            joinerNftId: joinedGame.joinerStake.nft_id.toNumber(),
            playerNumber: PLAYER_NUMBER_FOR_THIS_JOINER,
          });

          const joinedGame_ID = await getJoinedGame_Id_By_gameId(
            gameId,
            PLAYER_NUMBER_FOR_THIS_JOINER
          );

          if (joinedGame_ID === undefined)
            throw "joinedGame should have been inserted by now, but hasn't";

          const gameReq = await getGameReqBy_GameId(gameId);

          if (gameReq === undefined) throw "game request not created yet";

          if (
            isWalletAddress(joinedGame.creatorStake.nft_contract) &&
            isWalletAddress(joinedGame.joinerStake.nft_contract)
          ) {
            const creator = getHeadToHeadPlayer(
              joinedGame.creatorStake.staker,
              joinedGame.creatorStake.nft_contract,
              joinedGame.creatorStake.nft_id.toNumber()
            );

            const joiner = getHeadToHeadPlayer(
              joinedGame.joinerStake.staker,
              joinedGame.joinerStake.nft_contract,
              joinedGame.joinerStake.nft_id.toNumber()
            );

            // if (gameReq.join_game_requests.length === NUMBER_OF_PLAYERS - 1)
            //   return;

            const { create_game_requests, join_game_requests } = gameReq;

            // update joinGameRequest if it exists
            await drizzleDb
              .update(joinGameRequests)
              .set({ joinedGame: joinedGame_ID })
              .where(eq(joinGameRequests.joinHash, txHash));

            const joinGameIdentifier =
              gameReq.join_game_requests[0] &&
              gameReq.join_game_requests[0].joinGameIdentifier;

            if (creator && joiner && joinGameIdentifier) {
              headToHeadIo.io
                .to(create_game_requests.createGameIdentifier)
                .emit(
                  "headToHead:request:joinGame-confirmedOnSmartContract",
                  gameId,
                  creator,
                  joiner
                );

              join_game_requests.forEach((joinGameReq) => {
                if (joinGameReq.joinGameIdentifier)
                  headToHeadIo.io
                    .to(joinGameReq.joinGameIdentifier)
                    .emit(
                      "headToHead:request:joinGame-confirmedOnSmartContract",
                      gameId,
                      creator,
                      joiner
                    );
              });
            }
          }
        } catch (e) {
          console.error("gameJoin emitted by SC -error:", e);
        }
      }
    );
  }

  public gameLockContract: GameLock_contract;
  public provider: ethers.providers.JsonRpcProvider;

  public completeGame = async (_gameId: number, _winner: WinStatus) => {
    const ownerProvider = new Wallet(
      env_Vars.GameLock.OWNER_KEY,
      this.provider
    );
    const ownerGameLock = GameLock_contract__factory.connect(
      GAME_LOCK.SEPOLIA.address,
      ownerProvider
    );

    return await ownerGameLock.completeGame(_gameId, _winner);
  };
}

export const gameLock = new GameLock();

export async function createGameRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const createGameRequest = req.body as unknown;

    if (!isCreateGameRequestBody(createGameRequest))
      return res
        .status(400)
        .json({ message: "create game request incomplete/invalid" });

    if (createGameRequest.wallet != req.body.userAddress)
      return res.status(401).json({ message: "creator not same as user" });

    const createdGame_Id = await getCreatedGameWithHash(
      createGameRequest.txHash
    );

    const gameIdentifier = await insertCreateGameRequestAndGetIdentifier(
      createGameRequest.gameType,
      createGameRequest.txHash,
      createGameRequest.wallet,
      NUMBER_OF_PLAYERS,
      createdGame_Id,
      createGameRequest.private
    );

    const createGameRequestResponse: CreateGameRequestResponse = {
      isCreateGameRequestCreated: true,
      gameIdentifier,
    };

    return res.status(201).json(createGameRequestResponse);
  } catch (e) {
    console.error("createGameRequest-error:", e);
    res.status(500).json({ message: error500Message });
  }
}

export async function joinGameRequest(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const joinGameRequest = req.body as unknown;
    const userAddress = req.body.userAddress as string;

    if (!isJoinGameRequestBody(joinGameRequest))
      return res
        .status(400)
        .json({ message: "join game request incomplete/invalid" });

    if (joinGameRequest.wallet != userAddress)
      return res.status(401).json({ message: "creator not same as user" });

    async function getGameIdFromLogs(_joinTxHash: string): Promise<number> {
      const MAX_RETRIES = 10;
      const RETRY_DELAY_MS = 1000; // 1 second
      const transactionRetrievalError = new Error(
        `Failed to retrieve transaction receipt after ${MAX_RETRIES} attempts`
      );
      const GAME_ID_NOT_FOUND_MSG = "gameId of joined game not found from logs";

      let receipt;
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          console.log(`attempt ${attempt + 1} at fetching tx:${_joinTxHash}`);
          receipt = await gameLock.provider.getTransactionReceipt(_joinTxHash);
          if (receipt) break;
        } catch (error) {
          if (attempt === MAX_RETRIES - 1) throw transactionRetrievalError;
          await delay(RETRY_DELAY_MS);
        }
      }

      function parseGameIdFromReceipt(
        receipt: ethers.providers.TransactionReceipt,
        iface: ethers.utils.Interface
      ): number | null {
        for (const log of receipt.logs) {
          if (log) {
            const parsed = iface.parseLog(log);
            if (parsed.signature === "gameJoined(uint256,address)") {
              return parsed.args.gameId.toNumber() as number;
            }
          }
        }
        return null;
      }

      if (!receipt) throw transactionRetrievalError;

      let iface = new ethers.utils.Interface(gameLockAbiWithErc721);
      const gameId = parseGameIdFromReceipt(receipt, iface);

      if (gameId !== null) {
        return gameId;
      }

      throw new Error(GAME_ID_NOT_FOUND_MSG);
    }

    let gameId = await getGameIdFromLogs(joinGameRequest.txHash);

    let createdGameReq_ID = await getCreateGameRequestID_By_GameId(gameId);

    if (createdGameReq_ID === null) throw "game not created yet";

    const gameReq = await getGameReqById(createdGameReq_ID);

    if (
      gameReq?.create_game_requests.isGamePrivate &&
      gameReq.create_game_requests.privateGameJoiner !== userAddress
    )
      return res
        .status(400)
        .json({ message: "not authorized to join private game" });

    let gameIdentifier: string | null;

    if (gameReq && gameReq.join_game_requests.length) {
      gameIdentifier = gameReq.join_game_requests[0].joinGameIdentifier;
    } else {
      const id_JoinedGame = await getJoinedGame_Id_By_gameId(
        gameId,
        JOIN_PLAYER_NUMBER
      );

      gameIdentifier = await insert_JoinGameRequestAndGetIdentifier(
        joinGameRequest.txHash,
        joinGameRequest.wallet,
        id_JoinedGame,
        createdGameReq_ID,
        JOIN_PLAYER_NUMBER
      );
    }

    if (!gameIdentifier) throw "joinGameIdentifier null";
    const joinGameRequestResponse: JoinGameRequestResponse = {
      isJoinGameRequestUpdated: true,
      joinGameIdentifier: gameIdentifier,
    };
    return res.status(201).json(joinGameRequestResponse);
  } catch (e) {
    console.error("joinGameRequest-error:", e);
    res.status(500).json({ message: error500Message });
  }
}

export async function markPlayerAsReady(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // TODO add check if already marked as ready

    const markPlayerBody = req.body as unknown;

    if (!isHeadToHeadReqBody(markPlayerBody))
      return res
        .status(400)
        .json({ message: "mark player request incomplete/invalid" });

    const { gameId: gameID, playerType } = markPlayerBody;

    const notAPlayerInGame = await isUserNot_a_PlayerInGame(
      gameID,
      playerType,
      req.body.userAddress,
      JOIN_PLAYER_NUMBER
    );

    if (notAPlayerInGame)
      return res.status(401).json({ message: "user is not specified player" });

    const ids = await getCreatedAndJoined_ID_By_GameID(
      gameID,
      JOIN_PLAYER_NUMBER
    );
    if (!ids) {
      return res
        .status(400)
        .json({ message: "game not started or not joined" });
    }

    const isPlayerAlreadyReady = await getIsPlayerReady(ids, playerType);

    if (isPlayerAlreadyReady)
      return res.status(400).json({ message: "player already ready" });

    await readyPlayer(ids, playerType);

    res.status(200).json({ isMarkReadySuccess: true, playerType });

    if (await areAllPlayersReady(gameID)) {
      const gameType = await getGameTypeFromGameId(gameID);

      const identifiers = await getGameIdentifiers(ids.createdGame_ID);

      if (!identifiers || identifiers.joinGameIdentifiers.length === 0)
        return console.error("identifiers should exist:", ids);

      const { createGameIdentifier, joinGameIdentifiers } = identifiers;

      headToHeadIo.io
        .to(createGameIdentifier)
        .emit("headToHead:lobby:allPlayersReady-confirmed");

      joinGameIdentifiers.forEach((joinGameIdentifier) => {
        if (joinGameIdentifier)
          headToHeadIo.io
            .to(joinGameIdentifier)
            .emit("headToHead:lobby:allPlayersReady-confirmed");
      });

      setTimeout(
        () =>
          countDownToGameStart(
            createGameIdentifier,
            joinGameIdentifiers,
            gameID,
            STARTING_COUNT,
            gameType
          ),
        FOUR_SECONDS
      );
    }
  } catch (e) {
    console.error("markPlayerAsReady-error:", e);
    res.status(500).json({ message: error500Message });
  }
}

export async function genericPlay(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const headToHeadValidation = await validateHeadToHeadAndGetDetails(
      req.body,
      res
    );

    //don't need to handle res as it being passed, and handled in validateHeadToHeadAndGetDetails
    if (!headToHeadValidation.isValid) return;

    const headToHeadDetails = headToHeadValidation.headToHeadDetails;
    const gameSpecificDetails = headToHeadDetails.gameDetails;

    const gamePk = await getGamePKFromDB(
      headToHeadDetails.headToHeadRecordId,
      gameSpecificDetails.gameType
    );

    const gameValidation = await validateMatchingGameAndGetGameObjects(
      gamePk,
      headToHeadDetails,
      res
    );

    const detailsForWinner: DetailsForWinner = {
      gameType: gameSpecificDetails.gameType,
      gameID: headToHeadDetails.gameID,
      numberOfPlayers: headToHeadDetails.numberOfPlayers,
      headToHeadId: headToHeadDetails.headToHeadRecordId,
    };

    if (!gameValidation.isValid) return;

    const gameObject = gameValidation.gameObject || null;

    await playMatchingGame(headToHeadDetails, gamePk, res, gameObject);

    checkAndDeclareIfWinner(gamePk, detailsForWinner);
  } catch (e) {
    console.error("genericPlay- error:", e);
    res
      .status(500)
      .json({ status: false, message: "Could Not Continue. Try again later" });
  }
}

export async function get_ToJoinGamesList(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const gameType = String(req.query.gameType);

  if (!isGameType(gameType))
    return res.status(400).json({ message: "invalid game" });

  const gameID = Number(req.query.gameID);

  const creatorNftContract = req.query.creatorNftContract as unknown;
  const joinerNftContract = req.query.joinerNftContract as unknown;
  const creatorWalletAddress = req.query.creatorWalletAddress as unknown;

  const joinerAddress = req.body.userAddress as WalletAddress;

  const validatedParams = validateAndTypeQueryParams(
    gameID,
    creatorNftContract,
    joinerNftContract,
    creatorWalletAddress
  );

  const { openGames } = await getGamesAwaitingJoiner(
    gameType,
    validatedParams,
    joinerAddress
  );

  return res.status(200).json(openGames);
}

function countDownToGameStart(
  _createGameIdentifier: string,
  _joinGameIdentifiers: (string | null)[],
  _gameID: number,
  _count: number,
  _gameType: GameType
) {
  if (_count === 0) {
    startAndSignal(
      _createGameIdentifier,
      _joinGameIdentifiers,
      _gameType,
      _gameID
    );
    return;
  }

  headToHeadIo.io
    .to(_createGameIdentifier)
    .emit("headToHead:lobby:countdown", _count);

  _joinGameIdentifiers.forEach((joinGameIdentifier) => {
    if (joinGameIdentifier)
      headToHeadIo.io
        .to(joinGameIdentifier)
        .emit("headToHead:lobby:countdown", _count);
  });

  setTimeout(
    () =>
      countDownToGameStart(
        _createGameIdentifier,
        _joinGameIdentifiers,
        _gameID,
        _count - 1,
        _gameType
      ),
    COUNTDOWN_DELAY_IN_MS
  );
}

async function startAndSignal(
  _createGameIdentifier: string,
  _joinGameIdentifiers: (string | null)[],
  _gameType: GameType,
  _gameID: number
) {
  const createdGame = await createGamePairAndReturnDetails(
    _createGameIdentifier,
    "creator",
    _gameType,
    _gameID
  );
  if (createdGame === null)
    throw `creating head to head game failed for:${_createGameIdentifier}`;

  headToHeadIo.io
    .to(_createGameIdentifier)
    .emit("headToHead:lobby:game-active", createdGame);

  _joinGameIdentifiers.forEach(async (singleJGIdentifier) => {
    if (singleJGIdentifier) {
      const joinedGame = await createGamePairAndReturnDetails(
        singleJGIdentifier,
        "joiner",
        _gameType,
        _gameID
      );
      if (joinedGame === null)
        throw `joining head to head game failed for:${_createGameIdentifier}`;

      headToHeadIo.io
        .to(singleJGIdentifier)
        .emit("headToHead:lobby:game-active", joinedGame);
    }
  });
}

async function isUserNot_a_PlayerInGame(
  _gameID: number,
  _playerType: PlayerType,
  _userAddress: string,
  _playerNumber: number | undefined
): Promise<boolean> {
  const matchingWalletAddress = await getWalletFromRequestsTable(
    _gameID,
    _playerType,
    _playerNumber
  );

  return !matchingWalletAddress || matchingWalletAddress !== _userAddress;
}

function validateAndReturnGameDetail(
  _gameType: GameType,
  _scoreObj: unknown
): GameDetails | null {
  switch (_gameType) {
    case "higherNumber":
      if (isHigherNumberScoreObject(_scoreObj))
        return { gameType: _gameType, scoreObject: _scoreObj };
      return null;
    case "wordle":
      if (isAttemptWordleObj(_scoreObj))
        return { gameType: _gameType, scoreObject: _scoreObj };
      return null;
    default:
      throw `doesScoreObjectMatchGameType:${_gameType} not yet supported`;
  }
}

async function playMatchingGame(
  _headToHeadDetails: HeadToHeadDetails,
  _gameRecordId: number,
  _res: Response,
  gameObject: WordleGameStatus | null
) {
  const { userAddress, gameDetails } = _headToHeadDetails;
  const { gameType, scoreObject } = gameDetails;

  switch (gameType) {
    case "higherNumber":
      await playHigherNumber(_gameRecordId, scoreObject, userAddress, _res);
      break;
    case "wordle":
      if (!gameObject)
        throw `playMatchingGame-errror:gameObject required for ${gameType}`;
      await playWord(_gameRecordId, scoreObject, gameObject, _res);
      break;
    // case "minesweeper":

    default:
      throw `playMatchingGame:${gameType} not implemented`;
  }
}

async function getMatchingGamesForGameRecord(
  _gameRecordId: number,
  _gameType: GameType
): Promise<MatchingGamesArr> {
  let gameTable: typeof wordles | typeof higherNumbers;
  let pkCol: typeof wordles.wordleId | typeof higherNumbers.id;
  let scoreCol:
    | typeof wordles.normalizedScore
    | typeof higherNumbers.submittedNumber;
  let isGameCompleteCol:
    | typeof wordles.isWordleComplete
    | typeof higherNumbers.isHigherNumberComplete;

  switch (_gameType) {
    case "higherNumber":
      gameTable = higherNumbers;
      pkCol = higherNumbers.id;
      scoreCol = higherNumbers.submittedNumber;
      isGameCompleteCol = higherNumbers.isHigherNumberComplete;
      break;

    case "wordle":
      gameTable = wordles;
      pkCol = wordles.wordleId;
      scoreCol = wordles.normalizedScore;
      isGameCompleteCol = wordles.isWordleComplete;
      break;

    default:
      throw `getMatchingGamesForScGameId:${_gameType} not implemented`;
  }

  const matchingGames = await getMatchingHeadToHeadGames(
    _gameRecordId,
    gameTable,
    pkCol,
    scoreCol,
    isGameCompleteCol
  );

  if (!matchingGames)
    throw `getMatchingGamesForScGameId-error: no matching games for _gameRecordId:${_gameRecordId},gaemType:${_gameType}`;
  return matchingGames;
}

const STARTING_COUNT = 5;
const COUNTDOWN_DELAY_IN_MS = 2000;
const FOUR_SECONDS = 4000;

function sendErrorResponse(
  res: Response,
  message: string,
  status: number = 500
) {
  console.error(message);
  res.status(status).json({ status: false, message });
}

async function validateHeadToHeadAndGetDetails(
  body: unknown,
  res: Response
): Promise<ValidationResults> {
  if (!isHeadToHeadPlayRequest(body)) {
    sendErrorResponse(
      res,
      "head to head play request incorrectly formatted",
      400
    );
    return { isValid: false };
  }

  const { headToHeadRecordId, userAddress } = body;

  const { gameType, numberOfPlayers, scGameID } = await fetchHeadToHeadDetails(
    headToHeadRecordId
  );

  if (!isGameType(gameType)) {
    sendErrorResponse(res, "headToHead Id invalid", 400);
    return { isValid: false };
  }

  const scoreObject = validateAndReturnGameDetail(gameType, body.scoreObject);

  if (scoreObject === null) {
    sendErrorResponse(res, "score object is not compatible with the game", 400);
    return { isValid: false };
  }

  return {
    isValid: true,
    headToHeadDetails: {
      headToHeadRecordId,
      userAddress,
      numberOfPlayers,
      gameID: scGameID,
      gameDetails: scoreObject,
    },
  };
}

async function validateMatchingGameAndGetGameObjects(
  _gameRecordId: number,
  _headToHeadDetails: HeadToHeadDetails,
  _res: Response
): Promise<
  { isValid: true; gameObject?: WordleGameStatus } | { isValid: false }
> {
  const { userAddress, gameDetails } = _headToHeadDetails;
  const { gameType } = gameDetails;

  let isValid: boolean;
  switch (gameType) {
    case "higherNumber":
      isValid = await validateHigherNumber(_gameRecordId, userAddress, _res);
      if (isValid) return { isValid: true };
      return { isValid: false };
      break;
    case "wordle":
      const validateWordleResult = await validateWordle(
        _gameRecordId,
        gameDetails.scoreObject,
        _res
      );
      if (validateWordleResult.isValid)
        return {
          isValid: true,
          gameObject: validateWordleResult.attemptAnswer,
        };
      return { isValid: false };
      break;
    default:
      throw `validateMatchingGame:${gameType} not yet supported`;
  }
}

export async function checkAndDeclareIfWinner(
  gamePk: number,
  detailsForWinner: DetailsForWinner
) {
  const { gameType, numberOfPlayers, gameID, headToHeadId } = detailsForWinner;

  const matchingGames = await getMatchingGamesForGameRecord(gamePk, gameType);

  if (!haveAllPlayersPlayed(matchingGames, numberOfPlayers)) return;

  notifyGamesCompleted(matchingGames);

  const winner = await completeGameAndGetWinner(matchingGames, gameType);

  console.log("winner:", winner);

  if (winner.isTied) {
    await declareDraw(gameID, matchingGames);
  } else {
    await declareWinner(gameID, winner, matchingGames, gameType);
  }

  cleanupAfterGameComplete(gameType, gameID);
}

function haveAllPlayersPlayed(
  matchingGames: MatchingGamesArr,
  numberOfPlayers: number
) {
  return (
    numberOfPlayers === matchingGames.length &&
    matchingGames.every((record) => record.isGameComplete)
  );
}

function notifyGamesCompleted(matchingGames: MatchingGamesArr) {
  matchingGames.forEach((game) => {
    const identifier = game.createGameIdentifier ?? game.joinGameIdentifier;
    if (identifier) {
      headToHeadIo.io
        .to(identifier)
        .emit("headToHead:play:matchingGames-completed");
    }
  });
}

async function declareDraw(gameID: number, matchingGames: MatchingGamesArr) {
  try {
    const drawTx = await gameLock.completeGame(gameID, WinStatus.Draw);
    matchingGames.forEach((game) => {
      const identifier = game.createGameIdentifier ?? game.joinGameIdentifier;
      if (identifier) {
        headToHeadIo.io
          .to(identifier)
          .emit("headToHead:play:completed-tied", drawTx.hash);
      }
    });
    console.log("drawTx:", drawTx);
  } catch (err) {
    console.error("Error in declareDraw:", err);
  }
}

async function declareWinner(
  gameID: number,
  winner: WinnerObj,
  matchingGames: MatchingGamesArr,
  _gameType: GameType
) {
  const { winningGame } = winner;
  const winnerNumber = winningGame.isCreator
    ? WinStatus.CreatorWin
    : WinStatus.JoinerWin;
  const winnerWallet = winningGame.creatorWallet ?? winningGame.joinerWallet;

  if (!winnerWallet) return;

  try {
    cleanupAfterGameComplete(_gameType, gameID);

    const drawTx = await gameLock.completeGame(gameID, winnerNumber);
    matchingGames.forEach((game) => {
      const identifier = game.createGameIdentifier ?? game.joinGameIdentifier;
      if (identifier) {
        headToHeadIo.io
          .to(identifier)
          .emit("headToHead:play:completed-winner", winnerWallet, drawTx.hash);
      }
    });
    console.log("winTx:", drawTx);
  } catch (err) {
    console.error("Error in declareWinner:", err);
  }
}

function cleanupAfterGameComplete(_gameType: GameType, _gameId: number) {
  switch (_gameType) {
    case "wordle":
      wordle.clearGameToWord(_gameId);
  }
}

function validateAndTypeQueryParams(
  gameID: unknown,
  creatorNftContract: unknown,
  joinerNftContract: unknown,
  creatorWalletAddress: unknown
): ValidatedQueryParams {
  return {
    gameID:
      typeof gameID !== "number" || Number.isNaN(gameID) ? undefined : gameID,
    creatorNftContract:
      creatorNftContract && typeof creatorNftContract === "string"
        ? creatorNftContract
        : undefined,
    joinerNftContract:
      joinerNftContract && typeof joinerNftContract === "string"
        ? joinerNftContract
        : undefined,
    creatorWalletAddress:
      creatorWalletAddress && typeof creatorWalletAddress === "string"
        ? creatorWalletAddress
        : undefined,
  };
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
