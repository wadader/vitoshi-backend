import express from "express";
import {
  startPairs,
  clickZone,
  getPairsScoreEndpoint,
  abandonGameEndpoint,
} from "../controllers/pairs";
import { verifyUser } from "../middleware/authentication/authentication";

const pairsRouter = express.Router();

pairsRouter.post("/pairs", verifyUser, startPairs);
pairsRouter.patch("/zone", verifyUser, clickZone);
pairsRouter.get("/gameScore", getPairsScoreEndpoint);
pairsRouter.post("/abandon", verifyUser, abandonGameEndpoint);

export { pairsRouter };
