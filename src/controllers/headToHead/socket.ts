import { Server as httpServer } from "http";
import {
  HeadToHead_SocketData,
  HeadToHead_Io,
  HeadToHead_Socket as HeadToHead_Socket,
  HeadToHead_ClientToServerEvents,
  HeadToHead_ServerToClientEvents,
  HeadToHeadPlayer,
} from "../../types/headToHead_socket";
import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Server } from "socket.io";
import { corsOptions } from "../../app";
import { drizzleDb } from "../../database/database";
import { eq } from "drizzle-orm";
import { isWalletAddress } from "../../types/headToHead";
import { gameLock } from "./headToHead";
import {
  createGameRequests,
  createdGames,
  joinedGames,
} from "../../drizzle/schema/schema";
import {
  getGameReqBy_GameId,
  getAllGameReqBy_JoinGameIdentifer,
  getJoinGameReqBy_JoinGameIdentifer,
} from "../../model/headToHead/gameRequest";

export class HeadToHeadIo {
  io: HeadToHead_Io;
  constructor(express_Server: httpServer) {
    console.log(
      "constructing head to head socket: this messsage should only appear once"
    );
    this.io = new Server<
      HeadToHead_ClientToServerEvents,
      HeadToHead_ServerToClientEvents,
      DefaultEventsMap,
      HeadToHead_SocketData
    >(express_Server, {
      cors: corsOptions,
      connectionStateRecovery: {
        maxDisconnectionDuration: ONE_MINUTE,
      },
    });

    const onConnection = (socket: HeadToHead_Socket) => {
      socket.on("disconnect", (reason) => {
        if (reason === "server namespace disconnect") return;
      });

      socket.on("headToHead:gameCreated-request", async (gameIdentifier) => {
        const gameRequest = await drizzleDb.query.createGameRequests.findFirst({
          where: eq(createGameRequests.createGameIdentifier, gameIdentifier),
          columns: {
            isCreated: true,
            createGameIdentifier: true,
            createdGame: true,
          },
        });

        if (!gameRequest) {
          console.log("disconnecting socket");
          socket.emit("headToHead:smartContract:gameCreated-invalid");
          socket.disconnect();
          return;
        }

        socket.join(gameIdentifier);

        if (gameRequest.createdGame === null) {
          socket.emit("headToHead:smartContract:gameCreated-pending");
          return;
        }

        const createdGameInDb = await drizzleDb.query.createdGames.findFirst({
          where: eq(createdGames.id, gameRequest.createdGame),
          columns: {
            gameId: true,
            creatorWallet: true,
          },
        });

        if (createdGameInDb) {
          const createdGameInSmartContract =
            await gameLock.gameLockContract.Games(createdGameInDb.gameId);

          if (
            isWalletAddress(createdGameInDb.creatorWallet) &&
            isWalletAddress(createdGameInSmartContract.creator.nft_contract) &&
            isWalletAddress(createdGameInSmartContract.joiner.nft_contract)
          ) {
            let creator: HeadToHeadPlayer = {
              address: createdGameInDb.creatorWallet,
              nftContract: createdGameInSmartContract.creator.nft_contract,
              nftId: createdGameInSmartContract.creator.nft_id.toNumber(),
            };

            let joinerContract = {
              nftContract: createdGameInSmartContract.joiner.nft_contract,
            };

            socket.emit(
              "headToHead:smartContract:gameCreated-confirmed",
              createdGameInDb.gameId,
              creator,
              joinerContract
            );
          }
        }
      });

      socket.on("headToHead:gameJoined-request", async (gameIdentifier) => {
        const gameRequestPromise =
          getAllGameReqBy_JoinGameIdentifer(gameIdentifier);
        const userJoinedGamePromise =
          getJoinGameReqBy_JoinGameIdentifer(gameIdentifier);

        const [gameRequest, userJoinedGame] = await Promise.all([
          gameRequestPromise,
          userJoinedGamePromise,
        ]);
        // drizzleDb.query.createGameRequests.findFirst({
        //   where: eq(gameRequests.joinGameIdentifier, gameIdentifier),
        //   columns: {
        //     isJoined: true,
        //     createGameIdentifier: true,
        //     joinedGame: true,
        //     createdGame: true,
        //   },
        // });

        if (!gameRequest) return;

        const { create_game_requests, join_game_requests } = gameRequest;

        // if game hasn't been created yet, or join rest api not hit, joining it is invalid
        if (
          !create_game_requests ||
          !create_game_requests.isCreated ||
          !userJoinedGame
        ) {
          socket.emit("headToHead:smartContract:gameJoined-invalid");
          socket.disconnect();
          return;
        }

        socket.join(gameIdentifier);

        if (
          userJoinedGame.isJoined === false ||
          userJoinedGame.joinedGame === null
        ) {
          socket.emit("headToHead:smartContract:gameJoined-pending");
          return;
        }

        const joinedGame = await drizzleDb.query.joinedGames.findFirst({
          where: eq(joinedGames.id, userJoinedGame.joinedGame),
          columns: {
            gameId: true,
            joinerWallet: true,
          },
        });

        if (joinedGame) {
          const createdGameInSmartContract =
            await gameLock.gameLockContract.Games(joinedGame.gameId);

          const creator = getHeadToHeadPlayer(
            createdGameInSmartContract.creator.staker,
            createdGameInSmartContract.creator.nft_contract,
            createdGameInSmartContract.creator.nft_id.toNumber()
          );

          const joiner = getHeadToHeadPlayer(
            createdGameInSmartContract.joiner.staker,
            createdGameInSmartContract.joiner.nft_contract,
            createdGameInSmartContract.joiner.nft_id.toNumber()
          );
          if (creator && joiner) {
            this.io
              .to(create_game_requests.createGameIdentifier)
              .emit(
                "headToHead:smartContract:gameJoined-confirmed",
                joinedGame.gameId,
                creator,
                joiner
              );

            join_game_requests.forEach((joinGameReq) => {
              // if (joinGameReq.playerNumber !== userJoinedGame.playerNumber)
              if (joinGameReq.joinGameIdentifier)
                this.io
                  .to(joinGameReq.joinGameIdentifier)
                  .emit(
                    "headToHead:smartContract:gameJoined-confirmed",
                    joinedGame.gameId,
                    creator,
                    joiner
                  );
            });

            // socket.emit(
            //   "headToHead:gameJoined-confirmed",
            //   joinedGame.gameId,
            //   creator,
            //   joiner
            // );
          } else
            console.error(
              `socket-unexpected error: could not get creator:${creator} or joiner:${joiner}`
            );
        }
      });
    };
    this.io.on("connection", onConnection);
  }
}

export function getHeadToHeadPlayer(
  _address: string,
  _nftContract: string,
  _nftId: number
): HeadToHeadPlayer | null {
  if (isWalletAddress(_address) && isWalletAddress(_nftContract))
    return {
      address: _address,
      nftContract: _nftContract,
      nftId: _nftId,
    };
  return null;
}

const ONE_MINUTE = 60000;
