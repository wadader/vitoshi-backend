import { mkdir } from "fs/promises";
import multer, { diskStorage } from "multer";
import { isAddress } from "ethers/lib/utils";
import { NextFunction, Request, RequestHandler, Response } from "express";

import { players } from "../../controllers/init";
import { join } from "path";
import {
  ERR_NAME_PFP_NONCE,
  getErr_AddressInvalid,
  getErr_AddressMissing,
  getErr_AddressOrNameMissing,
  isHandledError,
} from "../../types/error";

const MAX_IMAGE_SIZE_IN_BYTES = 1000000; //1 MB

class Image {
  private createPlayerUploadSingle!: RequestHandler;
  private updatePlayerUploadSingle!: RequestHandler;

  constructor(private _userAvatarsDir: string, _imageFieldName: string) {
    this.createDirectory(_userAvatarsDir);

    const setUpCreatePlayerImageUpload = () => {
      const multerCreatedProfileImageStorage = diskStorage({
        destination: (req, file, callback) => {
          callback(null, _userAvatarsDir);
        },
        filename: (req, file, callback) => {
          const userAddress = req.body.userAddress;
          const userName = req.body.userName;

          const validationError = this.validateCreatePlayerFields(
            userAddress,
            userName
          );

          if (validationError) {
            return callback(validationError, "failed");
          }

          this.createPlayerAndGetPfpFilename(userAddress, userName)
            .then((pfpFilename) => callback(null, pfpFilename))
            .catch((err) => {
              callback(err, "failed");
            });
        },
      });

      const createPlayerImageUpload = multer({
        storage: multerCreatedProfileImageStorage,
        limits: { fileSize: MAX_IMAGE_SIZE_IN_BYTES },
      });

      this.createPlayerUploadSingle =
        createPlayerImageUpload.single(_imageFieldName);
    };

    const setupUpdatePlayerImageUpload = () => {
      const multerUpdatedImageStorage = diskStorage({
        destination: (req, file, callback) => {
          callback(null, _userAvatarsDir);
        },
        filename: (req, file, callback) => {
          const userAddress = req.body.userAddress;
          const validationError = this.validateUpdatePlayerFields(userAddress);

          if (validationError) {
            return callback(validationError, "failed");
          }

          this.updatePfpAndGetUpdatedPfpFilename(req.body.userAddress)
            .then((pfpFilename) => callback(null, pfpFilename))
            .catch((err) => {
              callback(err, "fail");
            });
        },
      });

      const updatePlayerImageUpload = multer({
        storage: multerUpdatedImageStorage,
        limits: { fileSize: MAX_IMAGE_SIZE_IN_BYTES },
      });

      this.updatePlayerUploadSingle =
        updatePlayerImageUpload.single(_imageFieldName);
    };

    setUpCreatePlayerImageUpload();
    setupUpdatePlayerImageUpload();
  }

  public createPlayerMw = (req: Request, res: Response, next: NextFunction) => {
    try {
      this.createPlayerUploadSingle(req, res, function (err) {
        if (err instanceof multer.MulterError) {
          res.status(400).json({ message: "wrong file/field uploaded" });
        } else if (err instanceof Error) {
          if (err.name === ERR_NAME_PFP_NONCE)
            res.status(500).json({ message: "try again later" });
          else if (isHandledError(err.name)) {
            res.status(400).json({ message: err.message });
          }
        }
        next(err);
      });
    } catch (e) {
      console.error("createPlayerMw-e:", e);
      return res.status(500);
    }
  };

  public updatePlayerMw = (req: Request, res: Response, next: NextFunction) => {
    try {
      this.updatePlayerUploadSingle(req, res, function (err) {
        if (err instanceof multer.MulterError) {
          res.status(400).json({ message: "wrong file/field uploaded" });
        } else if (err instanceof Error) {
          if (err.name === ERR_NAME_PFP_NONCE)
            res.status(500).json({ message: "try again later" });
          else if (isHandledError(err.name)) {
            res.status(400).json({ message: err.message });
          }
        }
        next(err);
      });
    } catch (e) {
      console.error(e);
      return res.status(500);
    }
  };

  private createDirectory = async (dir: string) => {
    try {
      const createdDir = await mkdir(dir, { recursive: true });
      console.log(`Image-constructor - created ${createdDir}`);
    } catch (err) {
      console.error("Image-constructor - Error creating directory:", err);
    }
  };

  private createPlayerAndGetPfpFilename = async (
    _userAddress: string,
    _userName: string
  ) => {
    try {
      const currentNonce = await players.getPfpNonce();
      const userAvatarFilename = `${_userAddress}_${currentNonce}.png`;
      const pfpLocation = `${this._userAvatarsDir}/${userAvatarFilename}`;
      const { createdPlayerId } = await players.create(
        _userAddress,
        pfpLocation,
        _userName
      );

      await players.incrementPfpNonce();

      console.log("Created player:", createdPlayerId);

      return userAvatarFilename;
    } catch (err) {
      throw err;
    }
  };

  private updatePfpAndGetUpdatedPfpFilename = async (_userAddress: string) => {
    try {
      const currentNonce = await players.getPfpNonce();
      const userAvatarFilename = `${_userAddress}_${currentNonce}.png`;
      const pfpLocation = `${this._userAvatarsDir}/${userAvatarFilename}`;
      await players.updatePfp(_userAddress, pfpLocation);
      await players.incrementPfpNonce();

      return userAvatarFilename;
    } catch (err) {
      throw err;
    }
  };

  private validateUpdatePlayerFields(userAddress: string): Error | null {
    if (!userAddress) {
      return getErr_AddressMissing(userAddress);
    }

    if (!isAddress(userAddress)) return getErr_AddressInvalid(userAddress);

    return null;
  }

  private validateCreatePlayerFields(
    userAddress: string,
    userName: string
  ): Error | null {
    if (!userAddress || !userName) {
      return getErr_AddressOrNameMissing(userAddress, userName);
    }

    if (!isAddress(userAddress)) return getErr_AddressInvalid(userAddress);

    return null;
  }
}

const userAvatarsDir = join(process.cwd() + "/uploads/imgs/user-avatars");
const imageFieldName = "pfp_image";
const image = new Image(userAvatarsDir, imageFieldName);

const createPlayerMw = image.createPlayerMw;
const updatePlayerMw = image.updatePlayerMw;

export { createPlayerMw, updatePlayerMw };
