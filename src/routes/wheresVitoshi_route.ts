import express from "express";
import { getUserScore } from "../controllers/games/wheresVitoshi";
import {
  startWheresVitoshi,
  guess,
  abandonGame,
  getAllCompletedGames,
} from "../controllers/games/wheresVitoshi";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { verifyNftOwnership } from "../middleware/nft/verifyNftOwnership";

const wheresVitoshiRouter = express.Router();

wheresVitoshiRouter.post(
  "/wheresVitoshi",
  verifyUser,
  verifyNftOwnership,
  startWheresVitoshi
);
wheresVitoshiRouter.post("/guess", verifyUser, guess);
wheresVitoshiRouter.post("/abandon", verifyUser, abandonGame);
wheresVitoshiRouter.get("/all-scores", getAllCompletedGames);
wheresVitoshiRouter.get("/score", getUserScore);

export { wheresVitoshiRouter };
