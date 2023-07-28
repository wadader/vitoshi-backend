import { NextFunction, Request, Response } from "express";
import { image } from "../../middleware/images/images";

const resProfileCreated = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log("created image file:", req.file);

    const pfpFilename: string = image.getFilenameFromLocation(
      req.body.pfpLocation
    );

    if (!pfpFilename) throw "new pfp filename not in body";
    res.status(201).json({
      message: "profile created",
      userName: req.body.userName,
      pfpFilename: pfpFilename,
    });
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

    const newPfpFilename: string = image.getFilenameFromLocation(
      req.body.pfpLocation
    );

    res
      .status(200)
      .json({ message: "profile updated", pfpFilename: newPfpFilename });
  } catch (err) {
    console.error("resProfileUpdated-err:", err);
  }
};

// const getImageForAddress = async (
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) => {
//   try {
//     // * we are using a body in what looks like a get req because our auth middleware attaches address to the body
//     const userAddress = req.body.userAddress;

//     if (!userAddress)
//       return res.status(401).send({ error: "Not authenticated" });

//     const pfpLocation = await profiles.getImageLocationForAddress(userAddress);

//     res.sendFile(pfpLocation);
//   } catch (err) {
//     console.error("getImageForAddress:-err", err);
//     res.status(500).send({ error: "Internal server error" });
//   }
// };

export { resProfileCreated, resProfileUpdated };
