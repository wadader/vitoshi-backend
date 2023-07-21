import { NextFunction, Request, Response } from "express";
import { rename, unlink } from "fs/promises";
import { getUser } from "../authentication/thirdwebAuth";
import { profiles } from "../../model/init";

const verifyUserAndProcessProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
  functionType: "update" | "create"
) => {
  const user = await getUser(req);

  const savedFile = req.file;
  console.log("savedFile:", savedFile);
  if (!savedFile) {
    return res.status(400).json({
      message: "No file attached",
    });
  }

  if (!user) {
    unlink(savedFile.path)
      .then(() => {
        console.log(`${savedFile.path} was deleted as no user authenticated`);
      })
      .catch((err) => {
        console.error("deleting-pfp-unauthenticated err:", err);
      });

    return res.status(401).json({
      message: "Not signed in.",
    });
  }

  const userAddress = user.address;

  if (functionType === "create") {
    const userName = req.body.userName;
    let err = profiles.validateCreatePlayerFields(userAddress, userName);
    if (err) return next(err);
    await createProfile(savedFile, userAddress, userName);
    req.body.userName;
  } else if (functionType === "update") await updatePfp(savedFile, userAddress);
  next();
};

const verifyUserAndCreateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  verifyUserAndProcessProfile(req, res, next, "create");
};

const verifyUserAndUpdateProfilePfp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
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
) {
  const currentNonce = await profiles.getPfpNonce();
  // changing the name by adding a nonce to ensure no collissions
  const newFilename = `${savedFile.filename}_${currentNonce}.png`;
  const newPfpLocation = `${savedFile.destination}/${newFilename}`;
  await rename(savedFile.path, newPfpLocation);
  await profiles.create(_userAddress, newPfpLocation, userName);
  await profiles.incrementPfpNonce();
}

export { verifyUserAndCreateProfile, verifyUserAndUpdateProfilePfp };
