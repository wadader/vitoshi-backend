import express from "express";
import {
  getCompletedTetrisData,
  getTetrisScoreEndpoint,
  startTetris_RestRequest,
} from "../controllers/games/tetris/tetris";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";

const tetrisRouter = express.Router();

tetrisRouter.post(
  "/tetris",
  verifyUser,
  verifyNftOwnership,
  startTetris_RestRequest
);
tetrisRouter.get("/score", getTetrisScoreEndpoint);
tetrisRouter.get("/all-scores", getCompletedTetrisData);

export { tetrisRouter };
