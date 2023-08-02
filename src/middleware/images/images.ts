import { mkdir } from "fs/promises";
import multer from "multer";
import { NextFunction, Request, RequestHandler, Response } from "express";

import { extname, join } from "path";
import { ERR_NAME_INVALID_FILE } from "../../types/error";
import sharp from "sharp";

const userAvatarsDirInit = join(
  process.cwd() + "/uploads/imgs/public/user-avatars"
);

const FILE_SIZE = {
  FIVE_MB: {
    bytes: 5000000,
    name: "THREE MB",
  },
} as const;

const MAX_IMAGE_SIZE = FILE_SIZE.FIVE_MB;

class Image {
  constructor(_userAvatarsDir: string, _imageFieldName: string) {
    this.userAvatarsDir = _userAvatarsDir;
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

    const memoryStorage = multer.memoryStorage();
    const pfpMulter = multer({
      // dest: _userAvatarsDir,
      storage: memoryStorage,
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

  saveImageAndGetLocation = async (
    file: Express.Multer.File,
    _userAddress: string
  ): Promise<string> => {
    const newFilename = `${_userAddress}_${Date.now()}.jpeg`;
    const pfpLocation = `${this.userAvatarsDir}/${newFilename}`;

    await sharp(file.buffer)
      .resize(300, 300)
      .toFormat("jpeg", { mozjpeg: true })
      .toFile(pfpLocation);
    return pfpLocation;
  };

  getFilenameFromLocation = (pfpLocation: string) => {
    if (!pfpLocation.startsWith(this.userAvatarsDir)) {
      throw new Error(
        "Invalid pfpLocation: does not start with userAvatarsDir"
      );
    }
    const filename = pfpLocation.slice(this.userAvatarsDir.length + 1);

    return filename;
  };

  private userAvatarsDir: string;
}

const imageFieldName = "pfp_image";
const image = new Image(userAvatarsDirInit, imageFieldName);

function pfpMiddleware(req: Request, res: Response, next: NextFunction) {
  image.pfpMulterMw(req, res, function (err) {
    if (!err) return next();
    if (err.name === ERR_NAME_INVALID_FILE)
      return res.status(400).json({ message: "invalid file name or type" });
    else if (err) {
      return res.sendStatus(500);
    }
  });
}

export { image, pfpMiddleware };
