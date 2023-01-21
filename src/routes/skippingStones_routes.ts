import express from "express";
import { guess, startSkippingStones } from "../controllers/skippingStones";
import { verifyUser } from "../middleware/authentication/authentication";

const skippingStonesRouter = express.Router();

skippingStonesRouter.post("/skippingStones", startSkippingStones); // removed authentication
// skippingStonesRouter.post("/skippingStones", verifyUser, startSkippingStones);
skippingStonesRouter.post("/guess", guess);
// skippingStonesRouter.patch("/skip", verifyUser, skip);
// skippingStonesRouter.get("/score", getPairsScoreEndpoint);
// skippingStonesRouter.post("/abandon", verifyUser, abandonGameEndpoint);

export { skippingStonesRouter };
