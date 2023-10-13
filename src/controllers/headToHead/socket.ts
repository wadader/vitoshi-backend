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
import {
  gameRequests,
  createdGames,
  joinedGames,
} from "../../database/schema/headToHead";
import { eq } from "drizzle-orm";
import { isWalletAddress } from "../../types/headToHead";
import { gameLock } from "./headToHead";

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
    });

    const onConnection = (socket: HeadToHead_Socket) => {
      socket.on("disconnect", (reason) => {
        console.log(socket.id, reason, "id, disconnect reason");
        if (reason === "server namespace disconnect") return;
      });

      socket.on("headToHead:gameCreated-request", async (gameIdentifier) => {
        const gameRequest = await drizzleDb.query.gameRequests.findFirst({
          where: eq(gameRequests.createGameIdentifier, gameIdentifier),
          columns: {
            isCreated: true,
            createGameIdentifier: true,
            createdGame: true,
          },
        });

        if (!gameRequest) {
          console.log("disconnecting socket");
          socket.emit("headToHead:gameCreated-invalid");
          socket.disconnect();
          return;
        }

        if (gameRequest.createdGame === null) {
          socket.join(gameIdentifier);
          socket.emit("headToHead:gameCreated-pending");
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
              "headToHead:gameCreated-confirmed",
              createdGameInDb.gameId,
              creator,
              joinerContract
            );
          }
        }
      });

      socket.on("headToHead:gameJoined-request", async (gameIdentifier) => {
        const gameRequest = await drizzleDb.query.gameRequests.findFirst({
          where: eq(gameRequests.joinGameIdentifier, gameIdentifier),
          columns: {
            isJoined: true,
            createGameIdentifier: true,
            joinedGame: true,
            createdGame: true,
          },
        });

        // if game hasn't been created yet, joining it is invalid
        if (!gameRequest || gameRequest.createdGame === null) {
          socket.emit("headToHead:gameJoined-invalid");
          socket.disconnect();
          return;
        }

        if (gameRequest.isJoined === false || gameRequest.joinedGame === null) {
          socket.join(gameIdentifier);
          socket.emit("headToHead:gameJoined-pending");
          return;
        }

        const joinedGameInDb = await drizzleDb.query.joinedGames.findFirst({
          where: eq(joinedGames.id, gameRequest.joinedGame),
          columns: {
            gameId: true,
            joinerWallet: true,
          },
        });

        if (joinedGameInDb) {
          const createdGameInSmartContract =
            await gameLock.gameLockContract.Games(joinedGameInDb.gameId);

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
            socket.emit(
              "headToHead:gameJoined-confirmed",
              joinedGameInDb.gameId,
              creator,
              joiner
            );

            this.io
              .to(gameRequest.createGameIdentifier)
              .emit(
                "headToHead:gameJoined-confirmed",
                joinedGameInDb.gameId,
                creator,
                joiner
              );
          } else
            console.error(
              `unexpected error: could not get creator:${creator} or joiner:${joiner}`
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
