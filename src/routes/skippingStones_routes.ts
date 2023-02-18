import express from "express";
import {
  getSkippingStonesScoreEndpoint,
  guess,
  startSkippingStones,
} from "../controllers/skippingStones";
import { getAllCompletedGames } from "../controllers/wheresVitoshi";
import { verifyUser } from "../middleware/authentication/authentication";

const skippingStonesRouter = express.Router();

skippingStonesRouter.post("/skippingStones", verifyUser, startSkippingStones); 
skippingStonesRouter.post("/guess", verifyUser, guess);
skippingStonesRouter.get("/score", getSkippingStonesScoreEndpoint);
skippingStonesRouter.get("/records", getAllCompletedGames);

export { skippingStonesRouter };
