import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ERR_NAME_PFP_NONCE, isHandledError } from "../../types/error";
import { profiles } from "../../model/init";

const processCreatedImage = async (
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
    if (err instanceof multer.MulterError) {
      res.status(400).json({ message: "wrong file/field uploaded" });
    } else if (err instanceof Error) {
      if (err.name === ERR_NAME_PFP_NONCE)
        res.status(500).json({ message: "try again later" });
      else if (isHandledError(err.name)) {
        res.status(400).json({ message: err.message });
      }
    }
  }
};

const processUpdatedImage = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("updated image file", req.file);
    res.status(200).json({ message: "profile updated" });
  } catch (err) {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ message: "wrong file/field uploaded" });
    } else if (err instanceof Error) {
      if (err.name === ERR_NAME_PFP_NONCE)
        res.status(500).json({ message: "try again later" });
      else if (isHandledError(err.name)) {
        res.status(400).json({ message: err.message });
      }
    }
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

// const getUserNameForAddress = async (
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) => {
//   try {
//     // * we are using a body in what looks like a req address because our auth middleware attaches address to the body
//     const userAddress = req.body.userAddress;

//     if (!userAddress)
//       return res.status(401).send({ error: "Not authenticated" });

//     const userName = await players.getUserNameForAddress(userAddress);

//     res.status(200).json({ userName });
//   } catch (err) {
//     console.error("getUserNameForAddress:-err", err);
//     res.status(500).send({ error: "Internal server error" });
//   }
// };

export {
  processCreatedImage,
  processUpdatedImage,
  getImageForAddress,
  // getUserNameForAddress,
};
