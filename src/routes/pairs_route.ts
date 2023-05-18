import express from "express";
import {
  handleClickZone,
  getPairsScoreEndpoint,
  abandonGameEndpoint,
  handleStartPairs,
} from "../controllers/games/pairs/pairs";
import { verifyUser } from "../middleware/authentication/authentication";

const pairsRouter = express.Router();

pairsRouter.get("/score", getPairsScoreEndpoint);
pairsRouter.post("/pairs", handleStartPairs);
pairsRouter.patch("/zone", handleClickZone);
pairsRouter.post("/abandon", abandonGameEndpoint);

export { pairsRouter };
