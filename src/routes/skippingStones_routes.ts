import express from "express";
import {
  getAllDidPass,
  getSkippingStonesScoreEndpoint,
  guess,
  startSkippingStones,
} from "../controllers/skippingStones";
import { verifyUser } from "../middleware/authentication/authentication";

const skippingStonesRouter = express.Router();

skippingStonesRouter.post("/skippingStones", verifyUser, startSkippingStones); // removed authentication
// skippingStonesRouter.post("/skippingStones", verifyUser, startSkippingStones);
skippingStonesRouter.post("/guess", verifyUser, guess);
// skippingStonesRouter.patch("/skip", verifyUser, skip);
skippingStonesRouter.get("/score", getSkippingStonesScoreEndpoint);
// skippingStonesRouter.post("/abandon", verifyUser, abandonGameEndpoint);
skippingStonesRouter.get("/records", getAllDidPass);

export { skippingStonesRouter };
