import express from "express";
import {
  getAllDidPass,
  getSkippingStonesScoreEndpoint,
  guess,
  startSkippingStones,
} from "../controllers/games/skippingStones/skippingStones";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";

const skippingStonesRouter = express.Router();

skippingStonesRouter.post(
  "/skippingStones",
  verifyUser,
  verifyNftOwnership,
  startSkippingStones
);
skippingStonesRouter.post("/guess", verifyUser, guess);
skippingStonesRouter.get("/score", getSkippingStonesScoreEndpoint);
skippingStonesRouter.get("/all-scores", getAllDidPass);

export { skippingStonesRouter };
