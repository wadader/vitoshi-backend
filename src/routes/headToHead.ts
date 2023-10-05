import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { createGameRequest } from "../controllers/headToHead/headToHead";

const headToHeadRouter = express.Router();

headToHeadRouter.post("/create", verifyUser, createGameRequest);

export { headToHeadRouter };
