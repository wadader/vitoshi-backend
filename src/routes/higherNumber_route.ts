import express from "express";
import { verifyUser } from "../middleware/authentication/verifyUser";
import { getNumbers, play } from "../controllers/games/higherNumber/higherNumber";


const higherNumberRouter = express.Router();

higherNumberRouter.patch("/higherNumber/number", verifyUser, play);
higherNumberRouter.get("/higherNumber/score",getNumbers);


export { higherNumberRouter };
