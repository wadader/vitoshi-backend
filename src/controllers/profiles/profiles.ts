import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ERR_NAME_PFP_NONCE, isHandledError } from "../../types/error";
import { profiles } from "../../model/init";

const resProfileCreated = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("created image file:", req.file);
    res
      .status(201)
      .json({ message: "profile created", userName: req.body.userName });
  } catch (err) {
    console.error("resProfileCreated-err:", err);
  }
};

const resProfileUpdated = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("updated image file", req.file);
    res.status(200).json({ message: "profile updated" });
  } catch (err) {
    console.error("resProfileUpdated-err:", err);
  }
};

const getImageForAddress = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // * we are using a body in what looks like a req address because our auth middleware attaches address to the body
    const userAddress = req.body.userAddress;

    if (!userAddress)
      return res.status(401).send({ error: "Not authenticated" });

    const pfpLocation = await profiles.getImageLocationForAddress(userAddress);

    res.sendFile(pfpLocation);
  } catch (err) {
    console.error("getImageForAddress:-err", err);
    res.status(500).send({ error: "Internal server error" });
  }
};

export {
  resProfileCreated,
  resProfileUpdated,
  getImageForAddress,
  // getUserNameForAddress,
};
