import { ethers } from "ethers";
import { GAME_LOCK, JOIN_PLAYER_NUMBER, NUMBER_OF_PLAYERS } from "./consts";
import { GameLock_contract, GameLock_contract__factory } from "../../contracts";
import { env_Vars, error500Message } from "../../config/config";
import { drizzleDb } from "../../database/database";
import {
  CreateGameRequestResponse,
  GameType,
  JoinGameRequestResponse,
  PlayerType,
  isCreateGameRequestBody,
  isGameType,
  isHash,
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
  setGameToCanStart,
  setGameToStopStart as closeGameStart,
  getCanStartBy_GameID,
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
  createdGames,
  joinGameRequests,
  joinedGames,
} from "../../drizzle/schema/schema";
import {
  insertHeadToHeadAndGetInsertedId,
  isHeadToHeadInserted,
} from "../../model/headToHead/headToHeadRecords";
import { higherNumber } from "../../model/higerNumber.ts/higerNumber";
import { eq } from "drizzle-orm";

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
                "headToHead:gameCreated-confirmed",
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
            playerNumber: PLAYER_NUMBER_FOR_THIS_JOINER,
          });

          console.log("sc:gameJoined-----");
          console.table({ _gameId, _joiner });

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

            const joinGameIdentifier =
              gameReq.join_game_requests[0].joinGameIdentifier;

            const { create_game_requests, join_game_requests } = gameReq;

            // update joinGameRequest if it exists
            await drizzleDb
              .update(joinGameRequests)
              .set({ joinedGame: joinedGame_ID })
              .where(eq(joinGameRequests.joinHash, txHash));

            if (creator && joiner && joinGameIdentifier) {
              headToHeadIo.io
                .to(create_game_requests.createGameIdentifier)
                .emit(
                  "headToHead:gameJoined-confirmed",
                  gameId,
                  creator,
                  joiner
                );

              join_game_requests.forEach((joinGameReq) => {
                if (joinGameReq.joinGameIdentifier)
                  headToHeadIo.io
                    .to(joinGameReq.joinGameIdentifier)
                    .emit(
                      "headToHead:gameJoined-confirmed",
                      gameId,
                      creator,
                      joiner
                    );
              });
            } else
              console.error(
                `controller-unexpected error: could not get creator:${creator} or joiner:${joiner}`
              );
          }
        } catch (e) {
          console.error("gameJoin emitted by SC -error:", e);
        }
      }
    );
  }

  public gameLockContract: GameLock_contract;
  public provider: ethers.providers.JsonRpcProvider;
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

    if (createdGameReq_ID === undefined) throw "game not created yet";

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

    if (await areAllPlayersReady(ids.createdGame_ID)) {
      const identifiers = await getGameIdentifiers(ids.createdGame_ID);

      if (!identifiers || identifiers.joinGameIdentifiers.length === 0)
        return console.error("identifiers should exist:", ids);

      const { createGameIdentifier, joinGameIdentifiers } = identifiers;

      headToHeadIo.io
        .to(createGameIdentifier)
        // .to(joinGameIdentifier)
        .emit("headToHead:allPlayersReady-confirmed");

      joinGameIdentifiers.forEach((joinGameIdentifier) => {
        if (joinGameIdentifier)
          headToHeadIo.io
            .to(joinGameIdentifier)
            .emit("headToHead:allPlayersReady-confirmed");
      });

      setTimeout(
        () => startCountDown(createGameIdentifier, joinGameIdentifiers, gameId),
        FIVE_SECONDS
      );
    }
  } catch (e) {
    console.error("markPlayerAsReady-error:", e);
    res.status(500).json({ message: error500Message });
  }
}

export async function startHeadToHead(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const startHeadToHeadBody = req.body as unknown;

    if (!isHeadToHeadReqBody(startHeadToHeadBody))
      return res
        .status(400)
        .json({ message: "start game request incomplete/invalid" });

    const { gameId, playerType } = startHeadToHeadBody;
    console.log("startHeadToHeadBody:", startHeadToHeadBody);
    const playerNumber =
      playerType === "creator" ? undefined : JOIN_PLAYER_NUMBER;

    const notAPlayerInGame = await isUserNot_a_PlayerInGame(
      gameId,
      playerType,
      req.body.userAddress,
      playerNumber
    );

    if (notAPlayerInGame)
      return res.status(401).json({ message: "user is not specified player" });

    // one player will call this. get the game - get the player type. create game
    // if creator, straight forward. if joiner, will also need joiner player number

    const isUnableToStartGame = !(await getCanStartBy_GameID(gameId));

    if (isUnableToStartGame)
      return res.status(400).json({ message: "cannot start game yet" });

    const isAlreadyStarted = await isHeadToHeadInserted(
      gameId,
      playerType,
      playerNumber
    );

    if (isAlreadyStarted)
      return res.status(400).json({ message: "game is already started" });

    const headtoHeadId = await insertHeadToHeadAndGetInsertedId(
      gameId,
      playerType,
      playerNumber
    );

    const gameType = await getGameTypeFromGameId(gameId);

    if (!isGameType(gameType)) throw "not a valid game type";

    const runningGameId = await insertGameAndReturnId(gameType, headtoHeadId);

    return res.status(201).json({
      isHeadToHeadStarted: true,
      runningGameId: runningGameId,
    });
  } catch (e) {
    console.error("startGame:", e);
    res.status(500).json({ message: error500Message });
  }
}

function startCountDown(
  _createGameIdentifier: string,
  _joinGameIdentifiers: (string | null)[],
  _gameId: number
) {
  countDownToGameStart(
    _createGameIdentifier,
    _joinGameIdentifiers,
    _gameId,
    STARTING_COUNT
  );
}

function countDownToGameStart(
  _createGameIdentifier: string,
  _joinGameIdentifiers: (string | null)[],
  _gameID: number,
  _count: number
) {
  if (_count === 0) {
    startAndSignal(_createGameIdentifier, _joinGameIdentifiers, _gameID);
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
        _count - 1
      ),
    COUNTDOWN_DELAY_SECS * 1000
  );
}

async function startAndSignal(
  _createGameIdentifier: string,
  _joinGameIdentifiers: (string | null)[],
  _gameId: number
) {
  const createdGameReqId = await getCreateGameRequestID_By_GameId(_gameId);
  if (createdGameReqId === undefined)
    throw `startHeadToHeadGame: no game created for gameId:${_gameId}`;
  await setGameToCanStart(createdGameReqId);

  headToHeadIo.io.to(_createGameIdentifier).emit("headToHead:canStart");

  _joinGameIdentifiers.forEach((joinGameIdentifier) => {
    if (joinGameIdentifier)
      headToHeadIo.io.to(joinGameIdentifier).emit("headToHead:canStart");
  });

  setTimeout(() => closeGameStart(createdGameReqId), OPEN_START_FOR_TIME);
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

async function insertGameAndReturnId(
  _gameType: GameType,
  _headToHeadId: number
): Promise<number> {
  switch (_gameType) {
    case "wordle":
      throw "wordle not implemented yet";
    case "minesweeper":
      "minesweeper not implemented yet";
    case "higherNumber":
      return await higherNumber.insertHeadToHeadAndReturnId(_headToHeadId);
    default:
      throw "game type is invalid";
  }
}

const STARTING_COUNT = 5;
const COUNTDOWN_DELAY_SECS = 2;
const OPEN_START_FOR_TIME = 600000;
const FIVE_SECONDS = 5000;
