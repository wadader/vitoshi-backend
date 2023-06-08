import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";
import {
  abandon,
  clickZone,
  flagZone,
  getAllScores,
  getScore,
  startGame,
} from "../controllers/games/minesweeper/minesweeper";

const minesweeperRouter = express.Router();

minesweeperRouter.get("/score", getScore);
// * get all scores route for each game returns an object with two properties: allRecords:records[], userRecords:records[]
minesweeperRouter.get("/all-scores", getAllScores);
minesweeperRouter.post(
  "/minesweeper",
  verifyUser,
  verifyNftOwnership,
  startGame
);
minesweeperRouter.patch("/zone", verifyUser, clickZone);
minesweeperRouter.patch("/flag", verifyUser, flagZone);
minesweeperRouter.post("/abandon", verifyUser, abandon);

export { minesweeperRouter };
