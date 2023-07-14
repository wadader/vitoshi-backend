import express from "express";
import { Request, Response } from "express";
import cors from "cors";
import { static as expressStatic } from "express";
import { join } from "path";
import { connection } from "./database/database";
import { env_Vars } from "./config/config";

import {
  authMiddleware,
  authRouter,
} from "./middleware/authentication/thirdwebAuth";

import { createServer } from "http";
import { Io } from "./controllers/games/tetris/socket/socket";
import { wordleRouter } from "./routes/wordle_routes";
import { imageRouter } from "./routes/images";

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

// const serveImagesMw = expressStatic(join(__dirname, "public"));
// app.use(serveImagesMw);

export const corsOptions: cors.CorsOptions = {
  origin: `https://${env_Vars.Auth.THIRDWEB_AUTH_DOMAIN}`,
  credentials: true,
};

app.use(cors(corsOptions));

// Now getUser function will be available on all routes
app.use(authMiddleware);

app.use("/api/wordle", wordleRouter);
app.use("/api/auth", authRouter);
// app.use("/api/image", imageRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.status(404).json({ status: "404" });
});

const dbConnection = connection;

const express_Server = app.listen(PORT, () => {
  console.log(`Server listening on ${PORT} - wordle standalone-v4`);
  const io = new Io(express_Server);
});
