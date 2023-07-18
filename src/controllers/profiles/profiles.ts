import { NextFunction, Request, Response } from "express";
import { players } from "../init";

const processUploadededImage = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("req.file:", req.file);
    res.status(201).json({ message: "profile created" });
  } catch (err) {
    res.send(500);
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

    const pfpLocation = await players.getImageLocationForAddress(userAddress);

    res.sendFile(pfpLocation);
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: "Internal server error" });
  }
};

export { processUploadededImage, getImageForAddress };
