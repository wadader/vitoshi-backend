import express from "express";
import {
  startWordle,
  attemptWord,
  abandonGame,
  getScores,
  getAttemptsInPastHours,
  getHighScoresBetweenDays,
} from "../controllers/games/wordle";
import { verifyUser } from "../middleware/authentication/verifyUser";

const wordleRouter = express.Router();

wordleRouter.post("/create", verifyUser, startWordle);
wordleRouter.post("/attempt", verifyUser, attemptWord);
wordleRouter.put("/abandon", verifyUser, abandonGame);
wordleRouter.get("/scores/:timeFrame", getScores);
wordleRouter.get("/high-scores/:startDate/:endDate", getHighScoresBetweenDays);
wordleRouter.get("/attempts", verifyUser, getAttemptsInPastHours);

export { wordleRouter };
