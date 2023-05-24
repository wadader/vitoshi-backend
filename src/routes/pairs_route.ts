import express from "express";
import {
  handleClickZone,
  getPairsScoreEndpoint,
  abandonGameEndpoint,
  handleStartPairs,
  getAllCompletedGames,
} from "../controllers/games/pairs/pairs";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";

const pairsRouter = express.Router();

pairsRouter.get("/score", getPairsScoreEndpoint);
pairsRouter.get("/score-all", getAllCompletedGames);
pairsRouter.post("/pairs", verifyUser, verifyNftOwnership, handleStartPairs);
pairsRouter.patch("/zone", verifyUser, handleClickZone);
pairsRouter.post("/abandon", abandonGameEndpoint);

export { pairsRouter };
