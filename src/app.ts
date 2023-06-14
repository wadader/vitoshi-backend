import express, { NextFunction } from "express";
import { Request, Response } from "express";
import cors from "cors";
import { connection } from "./database/database";
import { pairsRouter } from "./routes/pairs_route";
import { sliderRouter } from "./routes/slider_routes";
import { skippingStonesRouter } from "./routes/skippingStones_routes";
import { wheresVitoshiRouter } from "./routes/wheresVitoshi_route";
import { env_Vars } from "./config/config";

import {
  authMiddleware,
  authRouter,
} from "./middleware/authentication/thirdwebAuth";
import { nftRouter } from "./routes/nft_route";
import { tetrisRouter } from "./routes/tetris_route";

import { createServer } from "http";
import { Io } from "./controllers/games/tetris/socket/socket";
import { minesweeperRouter } from "./routes/minesweeper_route";
import { wordleRouter } from "./routes/wordle_routes";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
const PORT = env_Vars.App.BACKEND_PORT;

const app = express();
export const httpServer = createServer(app);

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.use(express.json());

// export const corsOptions: cors.CorsOptions = {
//   origin: "https://vitoshisgames.co.uk",
//   credentials: true,
// };

// export const corsOptions: cors.CorsOptions = {
//   origin: "https://localhost:5173",
//   credentials: true,
// };

export const corsOptions: cors.CorsOptions = {
  origin: "https://wordle-frontend.pages.dev/",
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
app.use("/api/minesweeper", minesweeperRouter);
app.use("/api/wordle", wordleRouter);
app.use("/api/nft", nftRouter);
app.use("/api/auth", authRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.status(404).json({ status: "404" });
});

const dbConnection = connection;

const express_Server = app.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
  const io = new Io(express_Server);
});
