import express from "express";
import { Request, Response } from "express";
import cors from "cors";
import { connection } from "./database/database";
import { env_Vars } from "./config/config";
import {
  authMiddleware,
  authRouter,
} from "./middleware/authentication/thirdwebAuth";
import { createServer } from "http";

import { wordleRouter } from "./routes/wordle_routes";
import { profileRouter } from "./routes/profile_route";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
// const PORT = env_Vars.App.BACKEND_PORT;

const app = express();
export const httpServer = createServer(app);

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.use(express.json());

const serveImagesMw = express.static("uploads/imgs/public/user-avatars");
app.use("/public", serveImagesMw);

export const corsOptions: cors.CorsOptions = {
  origin: `https://${env_Vars.Auth.THIRDWEB_AUTH_DOMAIN}`,
  credentials: true,
};

app.use(cors(corsOptions));

// Now getUser function will be available on all routes
app.use(authMiddleware);

app.use("/api/wordle", wordleRouter);
app.use("/api/auth", authRouter);
app.use("/api/profile", profileRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.status(404).json({ status: "404" });
});

const dbConnection = connection;

const PORT = process.env.PORT || env_Vars.App.BACKEND_PORT;

const express_Server = app.listen(PORT, () => {
  console.log(`Server listening on ${PORT} - wordle standalone-v6`);
  // const io = new Io(express_Server);
});
