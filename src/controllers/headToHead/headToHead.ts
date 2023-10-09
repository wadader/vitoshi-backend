import { ethers } from "ethers";
import { GAME_LOCK } from "./consts";
import { GameLock_contract, GameLock_contract__factory } from "../../contracts";
import { env_Vars, error500Message } from "../../config/config";
import { drizzleDb } from "../../database/database";
import {
  createGameRequests,
  createdGames,
} from "../../database/schema/headToHead";
import {
  CreateGameRequestResponse,
  GameType,
  Hash,
  isCreateGameRequestBody,
  isHash,
  isWallet,
} from "../../types/headToHead";
import { NextFunction, Request, Response } from "express";
import { getCreatedGameWithHash } from "../../model/headToHead/createdGame";
import {
  addCreatedGameToCreateGameRequest,
  getCreateGameRequest,
} from "../../model/headToHead/createGameRequest";
import { encryptor } from "../../utils/Encryption";
import { headToHeadIo } from "../../app";
import { abi } from "../../artifacts/abi";
import { HeadToHeadPlayer } from "../../types/headToHead_socket";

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

    this.gameLockContract.on(
      this.gameLockContract.filters["gameCreated"](),
      async (_gameId, _creator, c) => {
        const txHash = c.transactionHash;

        if (!isHash(txHash)) {
          console.error("tx hash of created game is invalid:", txHash);
          return;
        }

        const createdGame = await this.gameLockContract.Games(
          _gameId.toNumber()
        );

        console.log("createdGame", createdGame);

        drizzleDb
          .insert(createdGames)
          .values({
            hash: c.transactionHash,
            creatorWallet: _creator,
            gameId: _gameId.toNumber(),
          })
          .then(async () => {
            const gameReq = await getCreateGameRequest(txHash);

            if (gameReq === undefined) return;
            await addCreatedGameToCreateGameRequest(txHash, gameReq.id);

            if (isWallet(gameReq.creatorWallet)) {
              if (
                isWallet(_creator) &&
                isWallet(createdGame.creator.nft_contract) &&
                isWallet(createdGame.joiner.nft_contract)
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
                  .to(gameReq.gameIdentifier)
                  .emit(
                    "headToHead:gameCreated-confirmed",
                    _gameId.toNumber(),
                    creator,
                    joinerContract
                  );
              }
            }
          });
      }
    );

    this.gameLockContract.on(
      this.gameLockContract.filters["gameJoined"](),
      (gameId, joiner, c) => {
        console.log("--gameJoined--");
        console.log("gameId:", gameId);
        console.log("joiner:", joiner);
        console.log("c:", c);
      }
    );
  }

  public gameLockContract: GameLock_contract;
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

    if (createGameRequest.creatorWallet != req.body.userAddress)
      return res.status(401).json({ message: "creator not same as user" });

    const createdGameId = await getCreatedGameWithHash(
      createGameRequest.txHash
    );

    const gameIdentifier = await insertCreateGameRequestAndGetIdentifier(
      createGameRequest.gameType,
      createGameRequest.txHash,
      createGameRequest.creatorWallet,
      createdGameId
    );

    const createGameRequestResponse: CreateGameRequestResponse = {
      createGameRequestCreated: true,
      gameIdentifier,
    };

    return res.status(201).json(createGameRequestResponse);
  } catch (e) {
    console.error("createGameRequest-error:", e);
    res.status(500).json({ message: error500Message });
  }
}

async function insertCreateGameRequestAndGetIdentifier(
  _gameType: GameType,
  _txHash: string,
  _creatorWallet: string,
  _createdGameId?: number
) {
  const gameIdentifierString = `${_txHash}_${_creatorWallet}`;
  const game_identifier = encryptor
    .encrypt(Buffer.from(gameIdentifierString))
    .toString();

  await drizzleDb.insert(createGameRequests).values({
    gameType: _gameType,
    hash: _txHash,
    creatorWallet: _creatorWallet,
    isCreated: _createdGameId ? true : false,
    createdGame: _createdGameId,
    gameIdentifier: game_identifier,
  });

  return game_identifier;
}
