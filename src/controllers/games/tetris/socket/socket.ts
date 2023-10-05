import { Server } from "socket.io";
import {
  Tetris_ClientToServerEvents,
  Tetris_ServerToClientEvents,
  Tetris_SocketData,
  SocketUser,
  Tetris_Io,
  Tetris_Socket,
} from "../../../../types/tetris_socket";
import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Server as httpServer } from "http";
import { corsOptions } from "../../../../app";
import { connection } from "../../../../database/database";
import {
  queueMoveLeft,
  queueMoveRight,
  queueRotate,
  startGame,
} from "../tetris";

export class Io {
  io: Tetris_Io;
  constructor(express_Server: httpServer) {
    console.log("constructing io: this messsage should only appear once");
    this.io = new Server<
      Tetris_ClientToServerEvents,
      Tetris_ServerToClientEvents,
      DefaultEventsMap,
      Tetris_SocketData
    >(express_Server, {
      cors: corsOptions,
    });

    const registerSocketTetrisHandlers = (socket: Tetris_Socket) => {
      const createdTetrisGameId = socket.data.createdTetrisGameId;

      if (createdTetrisGameId === undefined) throw "socket details missing";

      socket.on("tetris:start", () => {
        console.log("starting tetris-id:", createdTetrisGameId);
        startGame(createdTetrisGameId, socket);
      });

      socket.on("tetris:rotate", () => {
        console.log("rotating tetris-id:", createdTetrisGameId);
        queueRotate(createdTetrisGameId);
      });

      socket.on("tetris:moveLeft", () => {
        console.log("moveLeft tetris-id:", createdTetrisGameId);
        queueMoveLeft(createdTetrisGameId);
      });

      socket.on("tetris:moveRight", () => {
        console.log("moveRight tetris-id:", createdTetrisGameId);
        queueMoveRight(createdTetrisGameId);
      });
    };

    const onConnection = (socket: Tetris_Socket) => {
      socket.on("disconnect", (reason) => {
        console.log(socket.id, reason, "id, disconnect reason");
        if (reason === "server namespace disconnect") return;
      });

      registerSocketTetrisHandlers(socket);
    };

    this.io.use(async (socket, socketNext) => {
      try {
        if (!socket.handshake || !socket.handshake.auth) {
          const authErr = new Error("Socket handshake or auth missing");
          return socketNext(authErr);
        }

        const gameIdentifierBuffer = socket.handshake.auth.gameIdentifier;
        const createdTetrisGameId = socket.handshake.auth.gameId;

        if (
          gameIdentifierBuffer === undefined ||
          createdTetrisGameId === undefined
        ) {
          const authErr = new Error("auth incomplete");
          return socketNext(authErr);
        }

        let game_identifier: Buffer;

        try {
          game_identifier = Buffer.from(gameIdentifierBuffer.data);
        } catch (err) {
          console.error(
            err,
            "error creating Buffer from gameIdentifierBuffer.data"
          );
          const authErr = new Error("Buffer creation error");
          return socketNext(authErr);
        }

        const getUserForGame = new Promise<SocketUser>(function (
          resolve,
          reject
        ) {
          connection.query(
            `SELECT
                  user_address,contestant
              FROM
                tetris_game
              WHERE
                  game_identifier = ? AND game_id = ?`,
            [game_identifier, createdTetrisGameId],
            function (error, results, fields) {
              if (error) {
                console.error("error-1:", error);
                return reject(error);
              } else {
                const resultsTyped = results as SocketUser;
                resolve(resultsTyped);
              }
            }
          );
        });

        const UserDetailsArr = await getUserForGame;

        const userDetails = UserDetailsArr.length && UserDetailsArr[0];
        if (!userDetails) return socketNext(new Error("User not verified"));

        socket.data.createdTetrisGameId = createdTetrisGameId;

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
