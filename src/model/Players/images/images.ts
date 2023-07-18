import { mkdir } from "fs/promises";
import multer, { diskStorage } from "multer";
import { Players } from "../Players";
import {
  getAddressInvalidError,
  getAddressMissingError,
  getAddressOrNameMissingError,
} from "../../../types/error";
import { isAddress } from "ethers/lib/utils";

const players = new Players();

class Image {
  public createPlayerImageUpload!: multer.Multer;
  public updatePlayerImageUpload!: multer.Multer;
  public imageFieldName: string;

  constructor(private _userAvatarsDir: string, _imageFieldName: string) {
    this.imageFieldName = _imageFieldName;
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

      this.createPlayerImageUpload = multer({
        storage: multerCreatedProfileImageStorage,
        limits: { fileSize: MAX_IMAGE_SIZE_IN_BYTES },
      });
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

      this.updatePlayerImageUpload = multer({
        storage: multerUpdatedImageStorage,
        limits: { fileSize: MAX_IMAGE_SIZE_IN_BYTES },
      });
    };

    setUpCreatePlayerImageUpload();
    setupUpdatePlayerImageUpload();
  }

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
      return getAddressMissingError(userAddress);
    }

    if (!isAddress(userAddress)) return getAddressInvalidError(userAddress);

    return null;
  }

  private validateCreatePlayerFields(
    userAddress: string,
    userName: string
  ): Error | null {
    if (!userAddress || !userName) {
      return getAddressOrNameMissingError(userAddress, userName);
    }

    if (!isAddress(userAddress)) return getAddressInvalidError(userAddress);

    return null;
  }
}

export { Image };

const MAX_IMAGE_SIZE_IN_BYTES = 1000000; //1 MB
