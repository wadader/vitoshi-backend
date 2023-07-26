import { NextFunction, Request, Response } from "express";
import { rename, unlink } from "fs/promises";
import { getUser } from "../authentication/thirdwebAuth";
import { profiles } from "../../model/init";
import {
  ERR_NAME_DUPLICATE,
  ERR_NAME_PFP_NONCE,
  isHandledError,
} from "../../types/error";
import multer from "multer";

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
  functionType: "update" | "create"
) => {
  const savedFile = req.file;
  if (!savedFile) throw "no file";
  const userAddress = user.address;

  if (functionType === "create") {
    const userName = req.body.userName;
    const err = profiles.validateCreatePlayerFields(userAddress, userName);
    if (err) throw err;

    const newPfpFilename = await createProfile(
      savedFile,
      userAddress,
      userName
    );

    req.body.newPfpFilename = newPfpFilename;
  } else if (functionType === "update") {
    await updatePfp(savedFile, userAddress);
  }
};

const verifyUserAndProcessProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
  functionType: "update" | "create"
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
    if (err instanceof multer.MulterError) {
      res.status(400).json({ message: "wrong file/field uploaded" });
    } else if (err instanceof Error) {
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

const verifyUserAndCreateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    verifyUserAndProcessProfile(req, res, next, "create");
  } catch (err) {
    next(err);
  }
};

const verifyUserAndUpdateProfilePfp = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  verifyUserAndProcessProfile(req, res, next, "update");
};

async function updatePfp(savedFile: Express.Multer.File, _userAddress: string) {
  const currentNonce = await profiles.getPfpNonce();
  // changing the name by adding a nonce to ensure no collissions
  const newFilename = `${savedFile.filename}_${currentNonce}.png`;
  const newPfpLocation = `${savedFile.destination}/${newFilename}`;
  await rename(savedFile.path, newPfpLocation);
  const oldPfpLocation = await profiles.getImageLocationForAddress(
    _userAddress
  );
  try {
    await unlink(oldPfpLocation);
    console.log(`${oldPfpLocation} previous pfp for ${_userAddress} deleted`);
  } catch (err) {
    throw err;
  }

  await profiles.updatePfp(_userAddress, newPfpLocation);
  await profiles.incrementPfpNonce();
}

async function createProfile(
  savedFile: Express.Multer.File,
  _userAddress: string,
  userName: string
): Promise<string> {
  const currentNonce = await profiles.getPfpNonce();
  // changing the name by adding a nonce to ensure no collissions
  const newFilename = `${savedFile.filename}_${currentNonce}.png`;
  const newPfpLocation = `${savedFile.destination}/${newFilename}`;
  await rename(savedFile.path, newPfpLocation);
  await profiles.create(_userAddress, newFilename, userName);
  await profiles.incrementPfpNonce();
  return newFilename;
}

export { verifyUserAndCreateProfile, verifyUserAndUpdateProfilePfp };
