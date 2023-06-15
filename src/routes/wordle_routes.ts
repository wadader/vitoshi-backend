import express from "express";
import {
  startWordle,
  attemptWord,
  abandonGame,
  getScore,
  getAllCompletedGames,
} from "../controllers/games/wordle";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";

const wordleRouter = express.Router();

wordleRouter.post("/create", verifyUser, verifyNftOwnership, startWordle);
wordleRouter.post("/attempt", verifyUser, attemptWord);
wordleRouter.put("/abandon", verifyUser, abandonGame);
wordleRouter.get("/score", getScore);
wordleRouter.get("/all-scores", getAllCompletedGames);

export { wordleRouter };
