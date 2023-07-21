import express from "express";
import { pfpMulterMw } from "../middleware/images/images";
import {
  getImageForAddress,
  processCreatedImage,
  processUpdatedImage,
} from "../controllers/profiles/profiles";
import { verifyUser } from "../middleware/authentication/verifyUser";
import {
  verifyUserAndCreateProfile,
  verifyUserAndUpdateProfilePfp,
} from "../middleware/images/verifyUserAndProcessPfp";

const profileRouter = express.Router();

profileRouter.post(
  "/profile",
  pfpMulterMw,
  verifyUserAndCreateProfile,
  processCreatedImage
);

profileRouter.patch(
  "/profile",
  pfpMulterMw,
  verifyUserAndUpdateProfilePfp,
  processUpdatedImage
);

profileRouter.get("/pfp", verifyUser, getImageForAddress);

// profileRouter.get("/user-name", getUserNameForAddress);

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
