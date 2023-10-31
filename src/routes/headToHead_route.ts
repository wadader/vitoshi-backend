import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import {
  createGameRequest,
  joinGameRequest,
  markPlayerAsReady,
  startHeadToHead,
} from "../controllers/headToHead/headToHead";

const headToHeadRouter = express.Router();

headToHeadRouter.post("/headToHead", verifyUser, createGameRequest);
headToHeadRouter.patch("/headToHead/join", verifyUser, joinGameRequest);
headToHeadRouter.patch("/headToHead/ready", verifyUser, markPlayerAsReady);
headToHeadRouter.post("/headToHead/game", verifyUser, startHeadToHead);

export { headToHeadRouter };
