import express from "express";
import { Request, Response } from "express";
import * as dotenv from "dotenv"; // see https://github.com/motdotla/dotenv#how-do-i-use-dotenv-with-import
import cors from "cors";

import { connection } from "./database/database";
import { pairsRouter } from "./routes/pairs_route";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
const PORT = 60003;

dotenv.config();

const app = express();

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.use(express.json());
app.use(cors());

app.use("/api/pairs", pairsRouter);

app.get("*", function (req: Request, res: Response) {
  console.log("404ing");
  res.json({ status: "404" });
});

const dbConnection = connection;

app.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});
