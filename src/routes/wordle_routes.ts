import express from "express";
import {
  startWordle,
  attempWord,
  abandonGame,
  getScoreData,
} from "../controllers/games/wordle";

const wordleRouter = express.Router();

wordleRouter.post("/create", startWordle);
wordleRouter.post("/attempt", attempWord);
wordleRouter.put("/abandon", abandonGame);
wordleRouter.get("/score", getScoreData);

export { wordleRouter };
