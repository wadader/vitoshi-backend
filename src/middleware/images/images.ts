import { mkdir } from "fs/promises";
import multer from "multer";
import { RequestHandler } from "express";

import { join } from "path";

const MAX_IMAGE_SIZE_IN_BYTES = 1000000; //1 MB

class Image {
  constructor(_userAvatarsDir: string, _imageFieldName: string) {
    this.createDirectory(_userAvatarsDir);
    const pfpMulter = multer({ dest: _userAvatarsDir });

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
export const imageFieldName = "pfp_image";
const image = new Image(userAvatarsDir, imageFieldName);
const pfpMulterMw = image.pfpMulterMw;

export { pfpMulterMw };
