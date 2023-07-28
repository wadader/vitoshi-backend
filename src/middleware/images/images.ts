import { mkdir } from "fs/promises";
import multer from "multer";
import { NextFunction, Request, RequestHandler, Response } from "express";

import { extname, join } from "path";
import { ERR_NAME_INVALID_FILE } from "../../types/error";

const FILE_SIZE = {
  TWO_MB: {
    bytes: 2000000,
    name: "TWO MB",
  },
} as const;

const MAX_IMAGE_SIZE = FILE_SIZE.TWO_MB;

class Image {
  constructor(_userAvatarsDir: string, _imageFieldName: string) {
    this.createDirectory(_userAvatarsDir);

    const checkFileType = function (
      file: Express.Multer.File,
      cb: multer.FileFilterCallback
    ) {
      //Allowed file extensions
      const PngAndJpgFileTypes = /jpeg|jpg|png/;

      //check extension names
      const extName = PngAndJpgFileTypes.test(
        extname(file.originalname).toLowerCase()
      );

      const mimeType = PngAndJpgFileTypes.test(file.mimetype);

      if (mimeType && extName) {
        return cb(null, true);
      } else {
        const invalidFileErr = new Error(
          `PNG,JPG,JPEG allowed, recieved mimeType__${
            file.mimetype
          },extension__${extname(file.originalname)}`
        );
        invalidFileErr.name = ERR_NAME_INVALID_FILE;
        cb(invalidFileErr);
      }
    };

    const pfpMulter = multer({
      dest: _userAvatarsDir,
      limits: {
        fileSize: MAX_IMAGE_SIZE.bytes,
      },
      fileFilter(req, file, callback) {
        checkFileType(file, callback);
      },
    });

    this.pfpMulterMw = pfpMulter.single(_imageFieldName);
  }

  private createDirectory = async (dir: string) => {
    try {
      await mkdir(dir, { recursive: true });
    } catch (err) {
      console.error("Image-constructor - Error creating directory:", err);
    }
  };

  public pfpMulterMw: RequestHandler;
}

export const userAvatarsDir = join(
  process.cwd() + "/uploads/imgs/public/user-avatars"
);
const imageFieldName = "pfp_image";
const image = new Image(userAvatarsDir, imageFieldName);
const pfpMulterMw = image.pfpMulterMw;

function pfpMiddleware(req: Request, res: Response, next: NextFunction) {
  pfpMulterMw(req, res, function (err) {
    if (!err) return next();
    if (err.name === ERR_NAME_INVALID_FILE)
      return res.status(400).json({ message: "invalid file name or type" });
    else if (err) {
      return res.sendStatus(500);
    }
  });
}

export { pfpMulterMw, pfpMiddleware };
