import express from "express";
import {
  startPairs,
  clickZone,
  getPairsGameScore,
} from "../controllers/pairs";
import { verifyUser } from "../middleware/authentication/authentication";

const pairsRouter = express.Router();

pairsRouter.post("/pairs", verifyUser, startPairs);
pairsRouter.patch("/pairs-zone", verifyUser, clickZone);
pairsRouter.get("/getPairsGameScore", getPairsGameScore);

export { pairsRouter };
