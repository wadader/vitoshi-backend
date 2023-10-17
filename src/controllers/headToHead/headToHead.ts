import { ethers } from "ethers";
import { GAME_LOCK } from "./consts";
import { GameLock_contract, GameLock_contract__factory } from "../../contracts";
import { env_Vars, error500Message } from "../../config/config";
import { drizzleDb } from "../../database/database";
import { createdGames, joinedGames } from "../../database/schema/headToHead";
import {
  CreateGameRequestResponse,
  JoinGameRequestResponse,
  isGameRequestBody,
  isHash,
  isMarkPlayerReqBody,
  isWalletAddress,
} from "../../types/headToHead";
import { NextFunction, Request, Response } from "express";

import {
  addCreatedGameToRequest,
  getCreateGameRequestByCreationHash,
  getGameRequestByJoinHash,
  getCreatedGame_Id_By_gameId,
  getJoinedGame_Id_By_gameId,
  insertCreateGameRequestAndGetIdentifier,
  getCreatedGameWithHash,
  join_GameRequestAndGetIdentifier,
  getCreatedAndJoined_ID_From_GameID,
  areAllPlayersReady,
  getGameIdentifiers,
  getGameReqById,
  getIsPlayerReady,
  // areAllPlayersReady,
  // getGameIdentifiers,
} from "../../model/headToHead/gameRequest";

import { headToHeadIo } from "../../app";
import { HeadToHeadPlayer } from "../../types/headToHead_socket";
import { gameLockAbiWithErc721 } from "../../artifacts/abi";
import { getHeadToHeadPlayer } from "./socket";

import {
  getGameRequest_id_FromCreatedGame_GameId,
  getWalletFromRequestsTable,
  readyPlayer,
} from "../../model/headToHead/gameRequest";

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

          if (gameReq === undefined) return;

          const idOfCreatedGame = await getCreatedGame_Id_By_gameId(gameId);

          if (idOfCreatedGame === undefined)
            throw "game should have been created by now, but hasn't";

          await addCreatedGameToRequest(txHash, idOfCreatedGame);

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

          await drizzleDb.insert(joinedGames).values({
            hash: txHash,
            joinerWallet: _joiner,
            gameId: gameId,
          });

          const joinedGame_ID = await getJoinedGame_Id_By_gameId(gameId);

          if (joinedGame_ID === undefined)
            throw "joinedGame should have been inserted by now, but hasn't";

          let gameReq_id = await getGameRequest_id_FromCreatedGame_GameId(
            gameId
          );

          if (gameReq_id === undefined) throw "game request id not created yet";

          const gameReq = await getGameReqById(gameReq_id);

          if (gameReq === undefined) throw "game request not created yet";

          if (gameReq.joinedGame !== null) return;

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

            await join_GameRequestAndGetIdentifier(
              txHash,
              _joiner,
              gameReq.id,
              joinedGame_ID
            );

            if (creator && joiner && gameReq.joinGameIdentifier) {
              headToHeadIo.io
                .to(gameReq.joinGameIdentifier)
                .emit(
                  "headToHead:gameJoined-confirmed",
                  _gameId.toNumber(),
                  creator,
                  joiner
                );

              headToHeadIo.io
                .to(gameReq.createGameIdentifier)
                .emit(
                  "headToHead:gameJoined-confirmed",
                  _gameId.toNumber(),
                  creator,
                  joiner
                );
            } else
              console.error(
                `unexpected error: could not get creator:${creator} or joiner:${joiner}`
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

    if (!isGameRequestBody(createGameRequest))
      return res
        .status(400)
        .json({ message: "create game request incomplete/invalid" });

    if (createGameRequest.wallet != req.body.userAddress)
      return res.status(401).json({ message: "creator not same as user" });

    const createdGameId = await getCreatedGameWithHash(
      createGameRequest.txHash
    );

    const gameIdentifier = await insertCreateGameRequestAndGetIdentifier(
      createGameRequest.gameType,
      createGameRequest.txHash,
      createGameRequest.wallet,
      createdGameId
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

    if (!isGameRequestBody(joinGameRequest))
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

    let gameReq_id = await getGameRequest_id_FromCreatedGame_GameId(gameId);

    if (gameReq_id === undefined) throw "game not created yet";

    const gameReq = await getGameReqById(gameReq_id);

    let gameIdentifier: string | null;

    if (gameReq && gameReq.joinedGame) {
      gameIdentifier = gameReq.joinGameIdentifier;
    } else {
      const id_JoinedGame = await getJoinedGame_Id_By_gameId(gameId);

      gameIdentifier = await join_GameRequestAndGetIdentifier(
        joinGameRequest.txHash,
        joinGameRequest.wallet,
        gameReq_id,
        id_JoinedGame
      );
    }

    if (!gameIdentifier) throw "joinGameIdentifier null";
    const joinGameRequestResponse: JoinGameRequestResponse = {
      isJoinGameRequestUpdated: true,
      joinGameIdentifier: gameIdentifier,
    };
    return res.status(201).json(joinGameRequestResponse);
  } catch (e) {
    console.error("joinGameRequest:", e);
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

    if (!isMarkPlayerReqBody(markPlayerBody))
      return res
        .status(400)
        .json({ message: "mark player request incomplete/invalid" });

    const { gameId, playerType } = markPlayerBody;

    const matchingWalletAddress = await getWalletFromRequestsTable(
      gameId,
      playerType
    );

    if (
      !matchingWalletAddress ||
      matchingWalletAddress !== req.body.userAddress
    )
      return res.status(401).json({ message: "user is not specified player" });

    const ids = await getCreatedAndJoined_ID_From_GameID(gameId);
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

    if (await areAllPlayersReady(ids)) {
      const identifiers = await getGameIdentifiers(ids);

      console.log(identifiers);

      if (!identifiers || !identifiers.joinGameIdentifier)
        return console.error("identifiers should exist:", ids);

      const { createGameIdentifier, joinGameIdentifier } = identifiers;

      headToHeadIo.io
        .to(createGameIdentifier)
        .to(joinGameIdentifier)
        .emit("headToHead:allPlayersReady-confirmed");
    }
  } catch (e) {
    console.error("markPlayerAsReady-error:", e);
    res.status(500).json({ message: error500Message });
  }
}

// async function testJoinGameLogs() {
//   const receipt = await provider.getTransactionReceipt(
//     "0xd2626b2c49cba499a9323bff9f1292a98d7397b2a24fbb848786faabf65c2397"
//   );
//   let iface = new ethers.utils.Interface(gameLockAbiWithErc721);

//   let logs = receipt.logs;
//   logs.forEach((log, i) => {
//     let parsed = iface.parseLog(log);
//     if (parsed.signature === "gameJoined(uint256,address)") {
//       console.log(`parsed-${i}:`, parsed);
//       let args = parsed.args;

//       console.log("args.gameId:", args.gameId.toNumber());
//     }
//   });
// }

// testJoinGameLogs();
