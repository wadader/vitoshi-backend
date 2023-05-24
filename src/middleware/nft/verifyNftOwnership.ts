import { NextFunction, Request, Response } from "express";
import { doesUserOwnValidContestant as getDoesUserOwnValidContestant } from "../../model/nfts/nfts";

export async function verifyNftOwnership(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const contestant = req.body.contestant;
  const userAddress = req.body.userAddress;

  if (
    contestant === undefined ||
    contestant === null ||
    userAddress === undefined ||
    userAddress === null ||
    typeof userAddress !== "string"
  )
    return res.status(400).json({
      message: "nft/contestant or user malformed",
    });

  const isUserNftInvalid = !(await getDoesUserOwnValidContestant(
    Number(contestant),
    userAddress
  ));

  if (isUserNftInvalid)
    return res
      .status(403)
      .json({ message: "user does not own this nft or it is not competing" });

  next();
}
