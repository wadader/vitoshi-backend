import { mkdir } from "fs/promises";
import multer from "multer";
import { RequestHandler } from "express";

import { join } from "path";


const MAX_IMAGE_SIZE_IN_BYTES = 1000000; //1 MB

class Image {
  constructor(private _userAvatarsDir: string, _imageFieldName: string) {
    this.createDirectory(_userAvatarsDir);
    const pfpMulter = multer({ dest: _userAvatarsDir });
    this.pfpMulterMw = pfpMulter.single(_imageFieldName);
  }

  private createDirectory = async (dir: string) => {
    try {
      const createdDir = await mkdir(dir, { recursive: true });
      console.log(`Image-constructor - created ${createdDir}`);
    } catch (err) {
      console.error("Image-constructor - Error creating directory:", err);
    }
  };

  public pfpMulterMw: RequestHandler;
}

const userAvatarsDir = join(process.cwd() + "/uploads/imgs/user-avatars");
export const imageFieldName = "pfp_image";
const image = new Image(userAvatarsDir, imageFieldName);
const pfpMulterMw = image.pfpMulterMw;

export { pfpMulterMw };
