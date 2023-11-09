import { Wallet, ethers } from "ethers";
import { GAME_LOCK, JOIN_PLAYER_NUMBER, NUMBER_OF_PLAYERS } from "./consts";
import { GameLock_contract, GameLock_contract__factory } from "../../contracts";
import { env_Vars, error500Message } from "../../config/config";
import { drizzleDb } from "../../database/database";
import {
  CreateGameRequestResponse,
  GameDetails,
  GameType,
  HeadToHeadDetails,
  JoinGameRequestResponse,
  MatchingGamesArr,
  PlayerType,
  ValidationResults,
  WinningPlayer,
  isCreateGameRequestBody,
  isGameType,
  isHash,
  isHeadToHeadPlayRequest,
  isHeadToHeadReqBody,
  isJoinGameRequestBody,
  isWalletAddress,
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
  createHead2HeadGameAndReturnInsertDetails,
  fetchHeadToHeadDetails,
  getMatchingHeadToHeadGames,
  getGamePKFromDB,
} from "../../model/headToHead/headToHead";
import { isHigherNumberScoreObject } from "../../types/higherNumber";
import {
  playHigherNumber,
  validateHigherNumber,
} from "../games/higherNumber/higherNumber";
import { higherNumber } from "../../model/higerNumber.ts/higerNumber";
import { WordleGameStatus, isAttemptWordleObj } from "../../types/wordle";
import { playWord, validateWordle } from "../games/wordle";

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

          const createdGame = await this.gameLockContract.Games(gameId);

          await drizzleDb.insert(createdGames).values({
            hash: gameCreatedEvent.transactionHash,
            creatorWallet: _creator,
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
            isWalletAddress(createdGame.creator.nft_contract) &&
            isWalletAddress(createdGame.joiner.nft_contract)
          ) {
            let creator: HeadToHeadPlayer = {
              address: _creator,
              nftContract: createdGame.creator.nft_contract,
              nftId: createdGame.creator.nft_id.toNumber(),
            };

            let joinerContract = {
              nftContract: createdGame.joiner.nft_contract,
            };

            headToHeadIo.io
              .to(gameReq.createGameIdentifier)
              .emit(
                "headToHead:smartContract:gameCreated-confirmed",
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
        console.log("sc:gameJoined-----");
        console.table({ _gameId, _joiner });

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
            isWalletAddress(joinedGame.creator.nft_contract) &&
            isWalletAddress(joinedGame.joiner.nft_contract)
          ) {
            const creator = getHeadToHeadPlayer(
              joinedGame.creator.staker,
              joinedGame.creator.nft_contract,
              joinedGame.creator.nft_id.toNumber()
            );

            const joiner = getHeadToHeadPlayer(
              joinedGame.joiner.staker,
              joinedGame.joiner.nft_contract,
              joinedGame.joiner.nft_id.toNumber()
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
                  "headToHead:smartContract:gameJoined-confirmed",
                  gameId,
                  creator,
                  joiner
                );

              join_game_requests.forEach((joinGameReq) => {
                if (joinGameReq.joinGameIdentifier)
                  headToHeadIo.io
                    .to(joinGameReq.joinGameIdentifier)
                    .emit(
                      "headToHead:smartContract:gameJoined-confirmed",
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

  public winGame = async (_gameId: number, _winner: WinningPlayer) => {
    const ownerProvider = new Wallet(
      env_Vars.GameLock.OWNER_KEY,
      this.provider
    );
    const ownerGameLock = GameLock_contract__factory.connect(
      GAME_LOCK.SEPOLIA.address,
      ownerProvider
    );

    return await ownerGameLock.winGame(_gameId, _winner);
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
      createdGame_Id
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

    if (!isJoinGameRequestBody(joinGameRequest))
      return res
        .status(400)
        .json({ message: "join game request incomplete/invalid" });

    if (joinGameRequest.wallet != req.body.userAddress)
      return res.status(401).json({ message: "creator not same as user" });

    async function getGameIdFromLogs(_joinTxHash: string): Promise<number> {
      const receipt = await gameLock.provider.getTransactionReceipt(
        _joinTxHash
      );
      let iface = new ethers.utils.Interface(gameLockAbiWithErc721);

      let logs = receipt.logs;
      for (let i = 0; i < logs.length; i++) {
        const logI = logs[i];
        if (logI) {
          let parsed = iface.parseLog(logI);
          if (parsed.signature === "gameJoined(uint256,address)") {
            let args = parsed.args;
            return args.gameId.toNumber() as number;
          }
        }
      }
      throw "gameId of joined game not found from logs";
    }

    let gameId = await getGameIdFromLogs(joinGameRequest.txHash);

    let createdGameReq_ID = await getCreateGameRequestID_By_GameId(gameId);

    if (createdGameReq_ID === null) throw "game not created yet";

    const gameReq = await getGameReqById(createdGameReq_ID);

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

    const { gameId, playerType } = markPlayerBody;

    const notAPlayerInGame = await isUserNot_a_PlayerInGame(
      gameId,
      playerType,
      req.body.userAddress,
      JOIN_PLAYER_NUMBER
    );

    if (notAPlayerInGame)
      return res.status(401).json({ message: "user is not specified player" });

    const ids = await getCreatedAndJoined_ID_By_GameID(
      gameId,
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

    if (await areAllPlayersReady(gameId)) {
      const gameType = await getGameTypeFromGameId(gameId);

      const identifiers = await getGameIdentifiers(ids.createdGame_ID);

      if (!identifiers || identifiers.joinGameIdentifiers.length === 0)
        return console.error("identifiers should exist:", ids);

      const { createGameIdentifier, joinGameIdentifiers } = identifiers;

      headToHeadIo.io
        .to(createGameIdentifier)
        .emit("headToHead:allPlayersReady-confirmed");

      joinGameIdentifiers.forEach((joinGameIdentifier) => {
        if (joinGameIdentifier)
          headToHeadIo.io
            .to(joinGameIdentifier)
            .emit("headToHead:allPlayersReady-confirmed");
      });

      setTimeout(
        () =>
          countDownToGameStart(
            createGameIdentifier,
            joinGameIdentifiers,
            gameId,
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

function countDownToGameStart(
  _createGameIdentifier: string,
  _joinGameIdentifiers: (string | null)[],
  _gameID: number,
  _count: number,
  _gameType: GameType
) {
  if (_count === 0) {
    startAndSignal(_createGameIdentifier, _joinGameIdentifiers, _gameType);
    return;
  }

  headToHeadIo.io
    .to(_createGameIdentifier)
    .emit("headToHead:countdown", _count);

  _joinGameIdentifiers.forEach((joinGameIdentifier) => {
    if (joinGameIdentifier)
      headToHeadIo.io
        .to(joinGameIdentifier)
        .emit("headToHead:countdown", _count);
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
  _gameType: GameType
) {
  const createdGame = await createHead2HeadGameAndReturnInsertDetails(
    _createGameIdentifier,
    "creator",
    _gameType
  );
  if (createdGame === null)
    throw `creating head to head game failed for:${_createGameIdentifier}`;

  headToHeadIo.io
    .to(_createGameIdentifier)
    .emit("headToHead:game:active", createdGame);

  _joinGameIdentifiers.forEach(async (singleJGIdentifier) => {
    if (singleJGIdentifier) {
      const createdGame = await createHead2HeadGameAndReturnInsertDetails(
        singleJGIdentifier,
        "joiner",
        _gameType
      );
      if (createdGame === null)
        throw `creating head to head game failed for:${_createGameIdentifier}`;

      headToHeadIo.io
        .to(singleJGIdentifier)
        .emit("headToHead:game:active", createdGame);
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

    const headToHeadDetails = headToHeadValidation.details;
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

    if (!gameValidation.isValid) return;

    const gameObject = gameValidation.gameObject || null;

    await playMatchingGame(headToHeadDetails, gamePk, res, gameObject);

    checkAndDeclareIfWinner(gamePk, headToHeadDetails, res);
  } catch (e) {
    console.error("genericPlay- error:", e);
    res
      .status(500)
      .json({ status: false, message: "Could Not Continue. Try again later" });
  }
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

  switch (_gameType) {
    case "higherNumber":
      gameTable = higherNumbers;
      pkCol = higherNumbers.id;
      scoreCol = higherNumbers.submittedNumber;
      break;

    case "wordle":
      gameTable = wordles;
      pkCol = wordles.wordleId;
      scoreCol = wordles.normalizedScore;
      break;

    default:
      throw `getMatchingGamesForScGameId:${_gameType} not implemented`;
  }

  const matchingGames = await getMatchingHeadToHeadGames(
    _gameRecordId,
    gameTable,
    pkCol,
    scoreCol
  );

  if (!matchingGames)
    throw `getMatchingGamesForScGameId-error: no matching games for _gameRecordId:${_gameRecordId},gaemType:${_gameType}`;
  return matchingGames;
}

async function completeGameAndGetWinner(
  _matchingGames: MatchingGamesArr,
  _gameType: GameType
): Promise<MatchingGamesArr[number]> {
  let winningOrder: WinningOrder;

  switch (_gameType) {
    case "higherNumber":
      winningOrder = "highestScoreWins";
      break;

    case "wordle":
      winningOrder = "highestScoreWins";
      break;

    default:
      throw `${_gameType} not implemented yet`;
  }

  const winningIndex = calculateWinningIndex(_matchingGames, winningOrder);

  const winnerHeadToHeadId = _matchingGames[winningIndex].headToHeadId;

  const createdGameRequestIdArr = await drizzleDb
    .select({
      createGameReqId: headToHead.createGameRequestId,
      joinGameCreateGameReqId: joinGameRequests.createGameRequestId,
    })
    .from(headToHead)
    .leftJoin(
      createGameRequests,
      eq(createGameRequests.id, headToHead.createGameRequestId)
    )
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.id, headToHead.joinGameRequestId)
    )
    .where(eq(headToHead.id, winnerHeadToHeadId));

  const createdGameReqId =
    createdGameRequestIdArr[0].createGameReqId ??
    createdGameRequestIdArr[0].joinGameCreateGameReqId;

  if (createdGameReqId == null) throw "invalid winner";

  await drizzleDb
    .update(createGameRequests)
    .set({ isGameCompleted: true })
    .where(eq(createGameRequests.id, createdGameReqId));

  await drizzleDb.insert(winners).values({ winningGame: winnerHeadToHeadId });

  return _matchingGames[winningIndex];
}

function calculateWinningIndex(
  _matchingGames: MatchingGamesArr,
  _winningOrder: WinningOrder
): number {
  let winnerIndex: number | undefined;

  // Define a comparator based on the winning order
  const isBetterScore =
    _winningOrder === "highestScoreWins"
      ? (current: number, extreme: number) => current > extreme
      : (current: number, extreme: number) => current < extreme;

  // Initialize based on winning order
  let extremeValue =
    _winningOrder === "highestScoreWins" ? -Infinity : Infinity;

  _matchingGames.forEach((item, index) => {
    if (item.score === null)
      throw `not all players have played-headToHeadId:${item.headToHeadId}`;

    // Use the comparator inside the loop
    if (isBetterScore(item.score, extremeValue)) {
      extremeValue = item.score;
      winnerIndex = index;
    }
  });

  if (winnerIndex === undefined) throw "winner not found";

  return winnerIndex;
}

type WinningOrder = "highestScoreWins" | "fewestTurnsWins";

const STARTING_COUNT = 5;
const COUNTDOWN_DELAY_IN_MS = 2000;
const FOUR_SECONDS = 4000;

// Error handler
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
    details: {
      headToHeadRecordId,
      userAddress,
      numberOfPlayers,
      scGameID,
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

async function checkAndDeclareIfWinner(
  _gamePk: number,
  _headToHeadDetails: HeadToHeadDetails,
  res: Response
) {
  const { gameDetails, numberOfPlayers, scGameID } = _headToHeadDetails;

  const matchingGames = await getMatchingGamesForGameRecord(
    _gamePk,
    gameDetails.gameType
  );

  const haveAllPlayersPlayed =
    numberOfPlayers === matchingGames.length &&
    matchingGames.every((record) => record.score !== null);

  if (!haveAllPlayersPlayed) return;

  matchingGames.forEach((_game) => {
    const identifier = _game.createGameIdentifier ?? _game.joinGameIdentifier;
    if (identifier)
      headToHeadIo.io.to(identifier).emit("headToHead:matchingGames:completed");
  });

  const winner = await completeGameAndGetWinner(
    matchingGames,
    gameDetails.gameType
  );

  const winnerNumber: WinningPlayer = winner.isCreator
    ? WinningPlayer.Creator
    : WinningPlayer.Joiner;

  const winnerWallet = winner.creatorWallet ?? winner.joinerWallet;

  if (!winnerWallet) return;

  gameLock.winGame(scGameID, winnerNumber).then((winTx) => {
    matchingGames.forEach((_game) => {
      const identifier = _game.createGameIdentifier ?? _game.joinGameIdentifier;
      if (identifier)
        headToHeadIo.io
          .to(identifier)
          .emit("headToHead:winner:finalized", winnerWallet, winTx.hash);
    });

    console.log("winTx:", winTx);
  });
}
