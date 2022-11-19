import express from "express";
import { Request, Response } from "express";
import cors from "cors";
import { Server, Socket } from "socket.io";

import { connection } from "./database/database";
import { pairsRouter } from "./routes/pairs_route";
import { tetrisRouter } from "./routes/tetris_route";
import { registerSocketTetrisHandlers } from "./controllers/tetris";
import { ErrorI } from "./middleware/authentication/types";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
const PORT = 60003;

const app = express();

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.use(express.json());
app.use(cors());

app.use("/api/pairs", pairsRouter);
app.use("/api/tetris", tetrisRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.status(400).json({ status: "404" });
});

const dbConnection = connection;

export const server = app.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
  console.log("Tetris Backend");
});

export const io = new Server(server, {
  cors: {
    origin: "https://vitoshisgames.co.uk",
  },
});

interface extendedSocket extends Socket {
  userAddress?: string;
  contestant?: number;
}

io.use(async (socket: extendedSocket, next) => {
  try {
    const userAddress = socket.handshake.auth.userAddress;
    const userKey = socket.handshake.auth.userKey;
    console.log(userAddress, "userAddress");
    console.log(userKey, "userKey");

    const getUserKeyForAddressPromise = new Promise<[{ userKey: string }]>(
      function (resolve, reject) {
        connection.query(
          "SELECT userKey from users WHERE userAddress = ?",
          [userAddress],
          function (error, results, fields) {
            if (error) {
              reject(error);
            } else {
              resolve(results);
            }
          }
        );
      }
    );
    const getUserKeyForAddress = await getUserKeyForAddressPromise;

    const fetchedKey =
      getUserKeyForAddress.length && getUserKeyForAddress[0].userKey;

    if (fetchedKey === userKey) {
      if (!socket.userAddress) socket.userAddress = userAddress;
      next();
    } else {
      const err: ErrorI = new Error("User not verified");
      return next(err);
    }
  } catch (err) {
    console.log(err, "authorizing socket error");
    const authErr = new Error("authorizing socket error");
    next(authErr);
  }
});

const onConnection = (socket: Socket) => {
  console.log(socket.id, "socket.id connected");

  socket.on("disconnect", (reason) => {
    console.log(socket.id, reason, "id, disconnect reason");
  });

  registerSocketTetrisHandlers(io, socket);
};

io.on("connection", onConnection);
