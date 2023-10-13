import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import {
  createGameRequest,
  joinGameRequest,
} from "../controllers/headToHead/headToHead";

const headToHeadRouter = express.Router();

headToHeadRouter.post("/create", verifyUser, createGameRequest);
headToHeadRouter.post("/join", verifyUser, joinGameRequest);

export { headToHeadRouter };
