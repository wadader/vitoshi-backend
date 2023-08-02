import { NextFunction, Request, Response } from "express";
import { unlink } from "fs/promises";
import { getUser } from "../authentication/thirdwebAuth";
import { profiles } from "../../model/init";
import {
  ERR_NAME_DUPLICATE,
  ERR_NAME_PFP_NONCE,
  isHandledError,
} from "../../types/error";
import { image } from "./images";
import { ProfileFunction } from "../../types/player";

const verifyUser = async (req: Request) => {
  const user = await getUser(req);
  if (!user) {
    const savedFile = req.file;
    if (savedFile) {
      unlink(savedFile.path)
        .then(() => {
          console.log(`${savedFile.path} was deleted as no user authenticated`);
        })
        .catch((err) => {
          console.error("deleting-pfp-unauthenticated err:", err);
        });
    }
  }
  return user;
};

const processProfile = async (
  req: Request,
  user: NonNullable<Awaited<ReturnType<typeof getUser>>>,
  functionType: ProfileFunction
) => {
  const savedFile = req.file;
  if (!savedFile) throw new Error("No file provided");

  const userAddress = user.address;

  let newPfpLocation: string = "";

  switch (functionType) {
    case "create":
      const userNameForCreate = validateAndSetUserName(req, userAddress);

      newPfpLocation = await createProfile(
        savedFile,
        userAddress,
        userNameForCreate
      );
      break;

    case "update":
      newPfpLocation = await updatePfp(savedFile, userAddress);
      break;

    default:
      throw new Error(`Invalid functionType provided: ${functionType}`);
  }

  req.body.pfpLocation = newPfpLocation;
};

const validateAndSetUserName = (req: Request, userAddress: string) => {
  const userName = req.body.userName;
  const err = profiles.validateCreatePlayerFields(userAddress, userName);
  if (err) throw err;
  return userName;
};

const verifyUserAndProcessProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
  functionType: ProfileFunction
) => {
  try {
    const user = await verifyUser(req);

    if (!user) {
      return res.status(401).json({
        message: "Not signed in.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "No file attached",
      });
    }

    await processProfile(req, user, functionType);
    next();
  } catch (err) {
    if (err instanceof Error) {
      if (err.name === ERR_NAME_PFP_NONCE)
        res.status(500).json({ message: "try again later" });
      else if (isHandledError(err.name)) {
        if (err.name === ERR_NAME_DUPLICATE)
          return res.status(400).json({ message: "username taken" });
        res.status(400).json({ message: err.message });
      }
    }
  }
};

const makeProfileHandler = (action: ProfileFunction) => {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      verifyUserAndProcessProfile(req, res, next, action);
    } catch (err) {
      next(err);
    }
  };
};

const verifyUserAndCreateProfile = makeProfileHandler("create");
const verifyUserAndUpdateProfilePfp = makeProfileHandler("update");

async function updatePfp(
  savedFile: Express.Multer.File,
  _userAddress: string
): Promise<string> {
  const newPfpLocation = await image.saveImageAndGetLocation(
    savedFile,
    _userAddress
  );

  const oldPfpLocation = await profiles.getImageLocationForAddress(
    _userAddress
  );
  try {
    await unlink(oldPfpLocation);
    console.log(`previous pfp:${oldPfpLocation}for ${_userAddress} deleted`);
  } catch (err) {
    throw err;
  }

  await profiles.updatePfp(_userAddress, newPfpLocation);

  return newPfpLocation;
}

async function createProfile(
  savedFile: Express.Multer.File,
  _userAddress: string,
  userName: string
): Promise<string> {
  const pfpLocation = await image.saveImageAndGetLocation(
    savedFile,
    _userAddress
  );
  await profiles.create(_userAddress, userName, pfpLocation);
  return pfpLocation;
}

export { verifyUserAndCreateProfile, verifyUserAndUpdateProfilePfp };
