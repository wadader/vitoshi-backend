import express from "express";
import { createPlayerMw, updatePlayerMw } from "../middleware/images/images";
import {
  getImageForAddress,
  processUploadededImage,
} from "../controllers/profiles/profiles";

const profileRouter = express.Router();

profileRouter.post(
  "/profile",
  (req, res, next) => {
    createPlayerMw(req, res, next);
  },
  processUploadededImage
);

profileRouter.patch(
  "/profile",
  (req, res, next) => {
    updatePlayerMw(req, res, next);
  },
  processUploadededImage
);

profileRouter.get("/pfp", getImageForAddress);

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
