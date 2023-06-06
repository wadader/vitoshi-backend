import express from "express";
import {
  getAllRecords,
  getSkippingStonesScoreEndpoint,
  guess,
  startSkippingStones as startStones,
} from "../controllers/games/skippingStones/skippingStones";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership as verifyNft } from "../middleware/nft/verifyNftOwnership";

const stonesRouter = express.Router();

stonesRouter.post("/skippingStones", verifyUser, verifyNft, startStones);
stonesRouter.post("/guess", verifyUser, guess);
stonesRouter.get("/score", getSkippingStonesScoreEndpoint);
stonesRouter.get("/all-scores", getAllRecords);

export { stonesRouter as skippingStonesRouter };
