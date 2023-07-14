import express from "express";

import { processUploadededImage } from "../controllers/images/images";
import { imageSingle } from "../middleware/images/images";
import { verifyUser } from "../middleware/authentication/verifyUser";

const imageRouter = express.Router();

imageRouter.post("/upload", imageSingle, processUploadededImage);
imageRouter.get("/test", (req, res, next) => {
  res.send("hit");
});

export { imageRouter };
