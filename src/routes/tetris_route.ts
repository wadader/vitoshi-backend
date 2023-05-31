import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";
import {
  getTetrisScoreEndpoint,
  startTetrisRequest,
} from "../controllers/games/tetris/tetris";

const tetrisRouter = express.Router();

tetrisRouter.post(
  "/tetris",
  verifyUser,
  verifyNftOwnership,
  startTetrisRequest
);
tetrisRouter.get("/score", getTetrisScoreEndpoint);

export { tetrisRouter };
