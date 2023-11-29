import { Server as httpServer } from "http";
import {
  HeadToHead_SocketData,
  HeadToHead_Io,
  HeadToHead_Socket as HeadToHead_Socket,
  HeadToHead_ClientToServerEvents,
  HeadToHead_ServerToClientEvents,
  HeadToHeadPlayer,
} from "../../types/headToHead_socket";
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
  getAllGameReqBy_JoinGameIdentifer,
  getJoinGameReqBy_JoinGameIdentifer,
} from "../../model/headToHead/gameRequest";
import { ExtendedError } from "socket.io/dist/namespace";

export class HeadToHeadIo {
  io: HeadToHead_Io;
  constructor(express_Server: httpServer) {
    console.log(
      "constructing head to head socket: this messsage should only appear once"
    );
    this.io = new Server<
      HeadToHead_ClientToServerEvents,
      HeadToHead_ServerToClientEvents,
      HeadToHead_SocketData
    >(express_Server, {
      cors: corsOptions,
      connectionStateRecovery: {
        maxDisconnectionDuration: FIVE_MINUTES,
      },
    });

    this.io.use(this.auth);

    const onConnection = (socket: HeadToHead_Socket) => {
      if (socket.recovered) {
        console.log("socket restored-rooms: ", socket.rooms);
        // recovery was successful: socket.id, socket.rooms and socket.data were restored
      } else {
        console.log("new socket-rooms: ", socket.rooms);
        // new or unrecoverable session
      }

      socket.on("disconnect", (reason) => {
        console.log("disconnect-reason:", reason);
        if (reason === "server namespace disconnect") return;
      });

      socket.on(
        "headToHead:request:createGame-request",
        async (gameIdentifier) => {
          const gameRequest =
            await drizzleDb.query.createGameRequests.findFirst({
              where: eq(
                createGameRequests.createGameIdentifier,
                gameIdentifier
              ),
              columns: {
                isCreated: true,
                createGameIdentifier: true,
                createdGame: true,
              },
            });

          if (!gameRequest) {
            console.log("disconnecting socket");
            socket.emit("headToHead:request:createGame-invalid");
            socket.disconnect();
            return;
          }

          socket.join(gameIdentifier);

          if (gameRequest.createdGame === null) {
            socket.emit("headToHead:request:createGame-pending");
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
              isWalletAddress(
                createdGameInSmartContract.creatorStake.nft_contract
              ) &&
              isWalletAddress(
                createdGameInSmartContract.joinerStake.nft_contract
              )
            ) {
              let creator: HeadToHeadPlayer = {
                address: createdGameInDb.creatorWallet,
                nftContract:
                  createdGameInSmartContract.creatorStake.nft_contract,
                nftId:
                  createdGameInSmartContract.creatorStake.nft_id.toNumber(),
              };

              let joinerContract = {
                nftContract:
                  createdGameInSmartContract.joinerStake.nft_contract,
              };

              socket.emit(
                "headToHead:request:createGame-confirmedOnSmartContract",
                createdGameInDb.gameId,
                creator,
                joinerContract
              );
            }
          }
        }
      );

      socket.on(
        "headToHead:request:joinGame-request",
        async (gameIdentifier) => {
          const gameRequestPromise =
            getAllGameReqBy_JoinGameIdentifer(gameIdentifier);
          const userJoinedGamePromise =
            getJoinGameReqBy_JoinGameIdentifer(gameIdentifier);

          const [gameRequest, userJoinedGame] = await Promise.all([
            gameRequestPromise,
            userJoinedGamePromise,
          ]);

          if (!gameRequest) return;

          const { create_game_requests, join_game_requests } = gameRequest;

          // if game hasn't been created yet, or join rest api not hit, joining it is invalid
          if (
            !create_game_requests ||
            !create_game_requests.isCreated ||
            !userJoinedGame
          ) {
            socket.emit("headToHead:request:joinGame-invalid");
            socket.disconnect();
            return;
          }

          socket.join(gameIdentifier);

          if (
            userJoinedGame.isJoined === false ||
            userJoinedGame.joinedGame === null
          ) {
            socket.emit("headToHead:request:joinGame-pending");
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
              createdGameInSmartContract.creatorStake.staker,
              createdGameInSmartContract.creatorStake.nft_contract,
              createdGameInSmartContract.creatorStake.nft_id.toNumber()
            );

            const joiner = getHeadToHeadPlayer(
              createdGameInSmartContract.joinerStake.staker,
              createdGameInSmartContract.joinerStake.nft_contract,
              createdGameInSmartContract.joinerStake.nft_id.toNumber()
            );
            if (creator && joiner) {
              this.io
                .to(create_game_requests.createGameIdentifier)
                .emit(
                  "headToHead:request:joinGame-confirmedOnSmartContract",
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
                      "headToHead:request:joinGame-confirmedOnSmartContract",
                      joinedGame.gameId,
                      creator,
                      joiner
                    );
              });
            } else
              console.error(
                `socket-unexpected error: could not get creator:${creator} or joiner:${joiner}`
              );
          }
        }
      );
    };

    this.io.on("connection", onConnection);
  }

  private auth = (
    socket: HeadToHead_Socket,
    socketNext: (_err?: ExtendedError | undefined) => void
  ) => {
    try {
      const gameIdentifier = socket.handshake.auth.gameIdentifier;

      console.log("gameIdentifier:", gameIdentifier);

      if (!gameIdentifier) {
        // const authErr = new Error("auth incomplete");
        return socketNext();
      }

      socket.join(gameIdentifier);
      socketNext();
    } catch (err) {
      console.error(err, "authorizing socket error");
      const authErr = new Error("authorizing socket error");
      socketNext(authErr);
    }
  };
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

const FIVE_MINUTES = 5 * 60 * 1000;
