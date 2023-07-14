import { mkdir } from "fs/promises";
import multer, { diskStorage } from "multer";
import { Players } from "../Players";
import { Request } from "express";
import { MysqlError } from "mysql/index";

const players = new Players();

class Image {
  private saveImages: multer.Multer;
  private imageFieldName: string;

  constructor(private _userAvatarsDir: string, _imageFieldName: string) {
    this.imageFieldName = _imageFieldName;
    this.createDirectory(_userAvatarsDir);

    const storage = diskStorage({
      destination: (req, file, callback) => {
        callback(null, _userAvatarsDir);
      },
      filename: (req, file, callback) => {
        this.createPlayerAndGetPfpFilename(req)
          .then((pfpFilename) => callback(null, pfpFilename))
          .catch((err) => {
            console.error("Error creating player:", err);
            callback(err, "fail");
          });
      },
    });

    this.saveImages = multer({ storage });
  }

  private createDirectory = async (dir: string) => {
    try {
      const createdDir = await mkdir(dir, { recursive: true });
      console.log(`Image-constructor - created ${createdDir}`);
    } catch (err) {
      console.error("Image-constructor - Error creating directory:", err);
    }
  };

  private createPlayerAndGetPfpFilename = async (req: Request) => {
    try {
      const currentNonce = await players.getPfpNonce();
      const userAvatarFilename = `${req.body.userAddress}_${currentNonce}.png`;
      const pfpLocation = `${this._userAvatarsDir}/${userAvatarFilename}`;
      const { createdPlayerId } = await players.create(
        req.body.userAddress,
        pfpLocation,
        req.body.userName
      );

      await players.incrementPfpNonce();

      console.log("Created player:", createdPlayerId);

      return userAvatarFilename;
    } catch (err) {
      throw err;
    }
  };

  public getUploadSingleImageMw = () => {
    try {
      return this.saveImages.single(this.imageFieldName);
    } catch (err) {
      console.error(err);
      throw err;
    }
  };
}
export { Image };
