import express from "express";
import {
  endTetris,
  getTetrisScoreEndpoint,
  startTetris,
  tetrisPlayerScored,
} from "../controllers/tetris";

import { verifyUser } from "../middleware/authentication/authentication";

const tetrisRouter = express.Router();

tetrisRouter.post("/tetris", verifyUser, startTetris);
tetrisRouter.post("/heartbeat", verifyUser, tetrisPlayerScored);
tetrisRouter.get("/score", getTetrisScoreEndpoint);
tetrisRouter.post("/end", endTetris);

export { tetrisRouter };
