import express from "express";
import { Request, Response } from "express";
import cors from "cors";
import { env_Vars } from "./config/config";
import {
  authMiddleware,
  authRouter,
} from "./middleware/authentication/thirdwebAuth";

import { wordleRouter } from "./routes/wordle_routes";
import { profileRouter } from "./routes/profile_route";
import { headToHeadRouter } from "./routes/headToHead_route";
import { HeadToHeadIo } from "./controllers/headToHead/socket";
import { higherNumberRouter } from "./routes/higherNumber_route";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
// const PORT = env_Vars.App.BACKEND_PORT;

const app = express();

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.use(express.json());

const serveImagesMw = express.static("uploads/imgs/public/user-avatars");
app.use("/public", serveImagesMw);

export const corsOptions: cors.CorsOptions = {
  origin: [
    `http://${env_Vars.Auth.THIRDWEB_AUTH_DOMAIN}`,
    "https://localhost:5174",
  ],
  credentials: true,
};

app.use(cors(corsOptions));

// Now getUser function will be available on all routes
app.use(authMiddleware);

app.use("/api/v1/wordle", wordleRouter);
app.use("/api/v1/headToHead", headToHeadRouter);
app.use("/api/v1/higherNumber", higherNumberRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/profile", profileRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.status(404).json({ status: "404" });
});

// railway provides this PORT directly
const PORT = process.env.PORT || env_Vars.App.BACKEND_PORT;

let headToHeadIo: HeadToHeadIo;

const express_Server = app.listen(PORT, () => {
  console.log(`Server listening on ${PORT} - wordle standalone-v6`);
  headToHeadIo = new HeadToHeadIo(express_Server);
});

export { headToHeadIo };
