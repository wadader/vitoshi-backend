// import { User } from "@thirdweb-dev/auth";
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
  createGameRequests,
  createdGames,
} from "../../database/schema/headToHead";
import { eq } from "drizzle-orm";
// import { getUser } from "../../middleware/authentication/thirdwebAuth";
import { isWallet } from "../../types/headToHead";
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
        console.log("headToHead:gameCreated-request -- recieved");
        const gameRequest = await drizzleDb.query.createGameRequests.findFirst({
          where: eq(createGameRequests.gameIdentifier, gameIdentifier),
          columns: {
            isCreated: true,
            gameIdentifier: true,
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

          console.log("createdGameInSmartContract", createdGameInSmartContract);

          if (
            isWallet(createdGameInDb.creatorWallet) &&
            isWallet(createdGameInSmartContract.creator.nft_contract) &&
            isWallet(createdGameInSmartContract.joiner.nft_contract)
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
      //
      this.io.use(async (socket, socketNext) => {
        try {
          // if (!socket.handshake || !socket.handshake.auth) {
          //   const authErr = new Error("Socket handshake or auth missing");
          //   return socketNext(authErr);
          // }

          // const gameIdentifier = socket.handshake.auth.gameIdentifier;
          // const headers = socket.handshake.headers;

          // if (gameIdentifier === undefined) {
          //   const authErr = new Error("auth incomplete");
          //   return socketNext(authErr);
          // }

          // const creatorWallet =
          //   await drizzleDb.query.createGameRequests.findFirst({
          //     where: eq(createGameRequests.gameIdentifier, gameIdentifier),
          //     columns: {
          //       creatorWallet: true,
          //       isCreated: true,
          //       createdGame: true,
          //     },
          //   });

          // if (!creatorWallet) return socketNext(new Error("User not verified"));

          socketNext();
        } catch (err) {
          console.error(err, "authorizing socket error");
          const authErr = new Error("authorizing socket error");
          socketNext(authErr);
        }
      });
    };
    this.io.on("connection", onConnection);
  }
}
