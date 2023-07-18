import express from "express";

import { processUploadededImage } from "../controllers/images/images";
import { createPlayerMw, updatePlayerMw } from "../middleware/images/images";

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

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
