import express from "express";
import { getTetrisScoreEndpoint } from "../controllers/tetris";

const tetrisRouter = express.Router();

tetrisRouter.get("/score", getTetrisScoreEndpoint);

export { tetrisRouter };
