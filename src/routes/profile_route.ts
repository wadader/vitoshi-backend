import express, { Request, Response } from "express";
import {
  resProfileCreated,
  resProfileUpdated,
} from "../controllers/profiles/profiles";
import {
  verifyUserAndCreateProfile,
  verifyUserAndUpdateProfilePfp,
} from "../middleware/images/verifyUserAndProcessPfp";
import { pfpMiddleware } from "../middleware/images/images";

const profileRouter = express.Router();

profileRouter.post(
  "/profile",
  pfpMiddleware,
  verifyUserAndCreateProfile,
  resProfileCreated
);

profileRouter.patch(
  "/profile",
  pfpMiddleware,
  verifyUserAndUpdateProfilePfp,
  resProfileUpdated
);

// profileRouter.get("/pfp", verifyUser, getImageForAddress);

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
