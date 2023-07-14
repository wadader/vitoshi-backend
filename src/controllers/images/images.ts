import { NextFunction, Request, Response } from "express";

const processUploadededImage = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("req.file:", req.file);
    res.send(req.file);
  } catch (err) {
    res.send(500);
  }
};

export { processUploadededImage };
