import express, { NextFunction } from "express";
import { Request, Response } from "express";
import cors from "cors";
import SimpleCrypto from "simple-crypto-js";
import { Server, Socket } from "socket.io";

import { connection } from "./database/database";
import { pairsRouter } from "./routes/pairs_route";
import { tetrisRouter } from "./routes/tetris_route";
import {
  abandonTetrisGame,
  registerSocketTetrisHandlers,
} from "./controllers/games/tetris/tetris";
import { sliderRouter } from "./routes/slider_routes";
import { skippingStonesRouter } from "./routes/skippingStones_routes";
import { wheresVitoshiRouter } from "./routes/wheresVitoshi_route";
import { env_Vars } from "./config/config";
import { ErrorI } from "./types/error";
import {
  authMiddleware,
  authRouter,
  getUser,
} from "./middleware/authentication/thirdwebAuth";
import { nftRouter } from "./routes/nft_route";
import { getDoesUserOwnValidContestant } from "./model/nfts/nfts";
import { ClientToServerEvents, ExtendedSocket } from "./types/socket";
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
  DefaultEventsMap
>(server, {
  cors: corsOptions,
});

let isSocketUserAuthenticated = new Map<string, boolean>();

//Tetris decrypt value from front-end
const tetrisCrypto = new SimpleCrypto(env_Vars.Game.TETRIS_KEY);

io.engine.use(authMiddleware);

io.engine.use((req: Request, res: Response, expressNext: NextFunction) => {
  try {
    getUser(req)
      .then((user) => {
        console.log("user:", user);
        if (!user) {
          const err: ErrorI = new Error("User not verified");
          return expressNext(err);
        }

        // io.use(async (socket: ExtendedSocket, socketNext) => {
        //   try {
        //     const contestant = socket.handshake.auth.contestant;

        //     console.log("contestant:", contestant);

        //     const isUserNftInvalid = !(await getDoesUserOwnValidContestant(
        //       Number(contestant),
        //       user.address
        //     ));

        //     console.log("isUserNftInvalid:", isUserNftInvalid);
        //     if (isUserNftInvalid) {
        //       const err: ErrorI = new Error("User does not have valid nft");
        //       socketNext(err);
        //       socket.disconnect(true);
        //     }

        //     socket.userAddress = user.address;
        //     socket.contestant = contestant;
        //     socketNext();
        //   } catch (e) {
        //     console.error("error setting socket address:", e);
        //     const authErr = new Error("error setting socket address");
        //     socketNext(authErr);
        //   }
        // });
      })
      .catch((error) => {
        throw error;
      });

    expressNext();
  } catch (e) {
    console.error("socket auth error:", e);
    const authErr = new Error("authorizing socket error");

    expressNext(authErr);
  }
});

export const userDisconnectTimerMap = new Map<string, NodeJS.Timeout>();

const waitForReconnectTimeInSeconds = 3000;

const onConnection = (socket: ExtendedSocket) => {
  const user_address = socket.userAddress;
  const contestant = socket.contestant;

  if (user_address === undefined || contestant === undefined)
    throw "socket on connect details missing";

  const userClickIdentifier = `${user_address}-${contestant}`;
  const userDisconnectTimer = userDisconnectTimerMap.get(userClickIdentifier);
  if (userDisconnectTimer) {
    clearTimeout(userDisconnectTimer);
  }

  socket.on("disconnect", (reason) => {
    console.log(socket.id, reason, "id, disconnect reason");
    if (reason === "server namespace disconnect") return;

    console.log(userClickIdentifier, "User Disconnected -Abandoning in 3s");
    const userDisconnectTimer = setTimeout(async () => {
      // abandon if game not ended.
      console.log("user socket disconnected, abandoning if not ended");
      await abandonTetrisGame(user_address, contestant, socket);
    }, waitForReconnectTimeInSeconds * 1000);

    userDisconnectTimerMap.set(userClickIdentifier, userDisconnectTimer);
  });

  registerSocketTetrisHandlers(socket);
};

io.on("connection", onConnection);
