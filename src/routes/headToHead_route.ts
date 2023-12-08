import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import {
  createGameRequest,
  genericPlay,
  get_ToJoinGamesList,
  joinGameRequest,
  markPlayerAsReady,
} from "../controllers/headToHead/headToHead";

const headToHeadRouter = express.Router();

headToHeadRouter.post("/headToHead", verifyUser, createGameRequest);
headToHeadRouter.patch("/headToHead/join", verifyUser, joinGameRequest);
headToHeadRouter.patch("/headToHead/ready", verifyUser, markPlayerAsReady);
headToHeadRouter.patch("/headToHead/game", verifyUser, genericPlay);
headToHeadRouter.get("/headToHead/toJoin", verifyUser,get_ToJoinGamesList);

export { headToHeadRouter };
