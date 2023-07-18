import { NextFunction, Request, Response } from "express";
import { Image } from "../../model/Players/images/images";
import multer from "multer";
import {
  ERR_ADDRESS_INVALID,
  ERR_DUPLICATE_,
  ERR_USER_DETAILS_MISSING,
} from "../../types/error";

const userAvatarsDir = "./uploads/imgs/user-avatars";
const imageFieldName = "pfp_image";

const image = new Image(userAvatarsDir, imageFieldName);

const createPlayerUploadSingle = image.createPlayerImageUpload.single(
  image.imageFieldName
);
const updatePlayerUploadSingle = image.updatePlayerImageUpload.single(
  image.imageFieldName
);

function createPlayerUploadSingleFunc(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    createPlayerUploadSingle(req, res, function (err) {
      if (err instanceof multer.MulterError) {
        res.status(400).json({ message: "wrong file/field uploaded" });
      } else if (err instanceof Error) {
        if (
          err.name === ERR_DUPLICATE_ ||
          err.name === ERR_USER_DETAILS_MISSING ||
          err.name === ERR_ADDRESS_INVALID
        ) {
          res.status(400).json({ message: err.message });
        }
      }
      next(err);
    });
  } catch (e) {
    console.error(e);
    return res.status(500);
  }
}

function updatePlayerUploadSingleFunc(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    updatePlayerUploadSingle(req, res, function (err) {
      if (err instanceof multer.MulterError) {
        res.status(400).json({ message: "wrong file/field uploaded" });
      } else if (err instanceof Error) {
        if (
          err.name === ERR_DUPLICATE_ ||
          err.name === ERR_USER_DETAILS_MISSING ||
          err.name === ERR_ADDRESS_INVALID
        ) {
          res.status(400).json({ message: err.message });
        }
      }
      next(err);
    });
  } catch (e) {
    console.error(e);
    return res.status(500);
  }
}

export { createPlayerUploadSingleFunc, updatePlayerUploadSingleFunc };
