import express from "express";
import { createPlayerMw, updatePlayerMw } from "../middleware/images/images";
import {
  getImageForAddress,
  processCreatedImage,
  processUpdatedImage,
} from "../controllers/profiles/profiles";

const profileRouter = express.Router();

profileRouter.post(
  "/profile",
  (req, res, next) => {
    createPlayerMw(req, res, next);
  },
  processCreatedImage
);

profileRouter.patch(
  "/profile",
  (req, res, next) => {
    updatePlayerMw(req, res, next);
  },
  processUpdatedImage
);

profileRouter.get("/pfp", getImageForAddress);

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
