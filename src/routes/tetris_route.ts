import express from "express";
import {
  getCompletedTetrisData,
  getTetrisScoreEndpoint,
} from "../controllers/games/tetris/tetris";

const tetrisRouter = express.Router();

tetrisRouter.get("/score", getTetrisScoreEndpoint);
tetrisRouter.get("/score-all", getCompletedTetrisData);

export { tetrisRouter };
