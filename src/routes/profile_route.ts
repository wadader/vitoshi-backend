import express from "express";

import { processUploadededImage } from "../controllers/images/images";
import {
  createPlayerUploadSingleFunc,
  updatePlayerUploadSingleFunc,
} from "../middleware/images/images";

const profileRouter = express.Router();

profileRouter.post(
  "/profile",
  (req, res, next) => {
    createPlayerUploadSingleFunc(req, res, next);
  },
  processUploadededImage
);

profileRouter.patch(
  "/profile",
  (req, res, next) => {
    updatePlayerUploadSingleFunc(req, res, next);
  },
  processUploadededImage
);

profileRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { profileRouter };
