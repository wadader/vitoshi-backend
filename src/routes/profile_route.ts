import express from "express";
import { pfpMulterMw } from "../middleware/images/images";
import {
  resProfileCreated,
  resProfileUpdated,
} from "../controllers/profiles/profiles";
import {
  verifyUserAndCreateProfile,
  verifyUserAndUpdateProfilePfp,
} from "../middleware/images/verifyUserAndProcessPfp";

const profileRouter = express.Router();

profileRouter.post(
  "/profile",
  pfpMulterMw,
  verifyUserAndCreateProfile,
  resProfileCreated
);

profileRouter.patch(
  "/profile",
  pfpMulterMw,
  verifyUserAndUpdateProfilePfp,
  resProfileUpdated
);

// profileRouter.get("/pfp", verifyUser, getImageForAddress);

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
