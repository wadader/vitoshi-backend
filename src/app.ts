import express, { NextFunction } from "express";
import { Request, Response } from "express";
import cors from "cors";
import { Server, Socket } from "socket.io";

import { connection } from "./database/database";
import { pairsRouter } from "./routes/pairs_route";
import { tetrisRouter } from "./routes/tetris_route";
import { onConnection } from "./controllers/games/tetris/tetris";
import { sliderRouter } from "./routes/slider_routes";
import { skippingStonesRouter } from "./routes/skippingStones_routes";
import { wheresVitoshiRouter } from "./routes/wheresVitoshi_route";
import { env_Vars } from "./config/config";

import {
  authMiddleware,
  authRouter,
} from "./middleware/authentication/thirdwebAuth";
import { nftRouter } from "./routes/nft_route";

import { ClientToServerEvents, SocketData } from "./types/socket";
import { DefaultEventsMap } from "socket.io/dist/typed-events";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
const PORT = env_Vars.App.BACKEND_PORT;

const app = express();

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.use(express.json());
let corsOptions: cors.CorsOptions = {
  origin: "https://localhost:5173",
  credentials: true,
};

app.use(cors(corsOptions));

// Now getUser function will be available on all routes
app.use(authMiddleware);
app.use("/api/pairs", pairsRouter);
app.use("/api/tetris", tetrisRouter);
app.use("/api/slider", sliderRouter);
app.use("/api/skippingStones", skippingStonesRouter);
app.use("/api/wheresVitoshi", wheresVitoshiRouter);
app.use("/api/nft", nftRouter);
app.use("/api/auth", authRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.status(400).json({ status: "404" });
});

const dbConnection = connection;

export const server = app.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
  console.log("f8 Backend v1");
});

export const io = new Server<
  ClientToServerEvents,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>(server, {
  cors: corsOptions,
});

export const userDisconnectTimerMap = new Map<string, NodeJS.Timeout>();

io.use(async (socket, next) => {
  try {
    const gameIdentifierString = socket.handshake.auth.game_identifier;
    const createdTetrisGameId = socket.handshake.auth.createdTetrisGameId;

    if (
      gameIdentifierString === undefined ||
      createdTetrisGameId === undefined
    ) {
      const authErr = new Error("auth incomplete");
      return next(authErr);
    }
    const game_identifier = Buffer.from(gameIdentifierString.data);

    const getUserForGame = new Promise<
      { user_address: string; contestant: number }[]
    >(function (resolve, reject) {
      connection.query(
        `SELECT
            user_address,contestant
          FROM
           tetris
          WHERE
            game_identifier = ? AND tetris_game_id = ?`,
        [game_identifier, createdTetrisGameId],
        function (error, results, fields) {
          if (error) {
            reject(error);
          } else {
            resolve(results);
          }
        }
      );
    });
    const UserDetailsArr = await getUserForGame;

    const userDetails = UserDetailsArr.length && UserDetailsArr[0];
    if (!userDetails) return next(new Error("User not verified"));

    const { user_address, contestant } = userDetails;

    socket.data.userAddress = user_address;
    socket.data.contestant = contestant;
    socket.data.createdTetrisGameId = createdTetrisGameId;

    next();
  } catch (err) {
    console.log(err, "authorizing socket error");
    const authErr = new Error("authorizing socket error");
    next(authErr);
  }
});

io.on("connection", onConnection);
