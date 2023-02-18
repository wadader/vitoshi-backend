import express from "express";
import {
  abandonGame,
  getAllCompletedGames,
  getUserScore,
  guess,
  startWheresVitoshi,
  test,
} from "../controllers/wheresVitoshi";
import { verifyUser } from "../middleware/authentication/authentication";

const wheresVitoshiRouter = express.Router();

wheresVitoshiRouter.get("/", test);

wheresVitoshiRouter.post("/wheresVitoshi", verifyUser, startWheresVitoshi);
wheresVitoshiRouter.post("/guess", verifyUser, guess);
wheresVitoshiRouter.post("/abandon", verifyUser, abandonGame);
wheresVitoshiRouter.get("/scores", getAllCompletedGames);
wheresVitoshiRouter.get("/userScore", getUserScore);

export { wheresVitoshiRouter };
