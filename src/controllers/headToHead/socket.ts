import { User } from "@thirdweb-dev/auth";
import { Server as httpServer } from "http";
import {
  HeadToHead_SocketData,
  HeadToHead_Io,
  HeadToHead_Socket as HeadToHead_Socket,
  HeadToHead_ClientToServerEvents,
  HeadToHead_ServerToClientEvents,
} from "../../types/headToHead_socket";
import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Server } from "socket.io";
import { corsOptions } from "../../app";
import { drizzleDb } from "../../database/database";
import { createGameRequests } from "../../database/schema/headToHead";
import { eq } from "drizzle-orm";
import { getUser } from "../../middleware/authentication/thirdwebAuth";

export class HeadToHeadIo {
  io: HeadToHead_Io;
  constructor(express_Server: httpServer) {
    console.log(
      "constructing haed to head socket: this messsage should only appear once"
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
        const gameRequest = await drizzleDb.query.createGameRequests.findFirst({
          where: eq(createGameRequests.gameIdentifier, gameIdentifier),
          columns: {
            // creatorWallet: true,
            isCreated: true,
            // createdGame: true,
            gameIdentifier: true,
          },
        });

        if (!gameRequest) {
          socket.emit("headToHead:gameCreated-invalid");
          socket.disconnect();
          return;
        }

        if (gameRequest.isCreated)
          socket.emit("headToHead:gameCreated-confirmed");
        else {
          socket.join(gameIdentifier);
          socket.emit("headToHead:gameCreated-pending");
        }
      });
    };

    this.io.use(async (socket, socketNext) => {
      try {
        // if (!socket.handshake || !socket.handshake.auth) {
        //   const authErr = new Error("Socket handshake or auth missing");
        //   return socketNext(authErr);
        // }

        // const gameIdentifier = socket.handshake.auth.gameIdentifier;
        const headers = socket.handshake.headers;

        getUser

        console.log("headers:", headers);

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

    this.io.on("connection", onConnection);
  }
}
