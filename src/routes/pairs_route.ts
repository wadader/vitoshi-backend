import express from "express";
import {
  startPairs,
  clickZone,
  getPairsTimeClickedEndpoint,
} from "../controllers/pairs";
import { verifyUser } from "../middleware/authentication/authentication";

const pairsRouter = express.Router();

pairsRouter.post("/pairs", verifyUser, startPairs);
pairsRouter.patch("/pairs-zone", verifyUser, clickZone);
pairsRouter.get("/getPairsGameScore", getPairsTimeClickedEndpoint);

export { pairsRouter };
