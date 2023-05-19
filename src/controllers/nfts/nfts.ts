import { NextFunction, Request, Response } from "express";
import { VitoshiNft, AlchemyNft, isAlchemyNft } from "../../types/nfts";
import { model_getAllUserNfts } from "../../model/nfts/nfts";

async function getUserNfts(req: Request, res: Response, next: NextFunction) {
  try {
    const userAddress = req.query.userAddress;
    if (!userAddress) {
      res.status(400).json({ message: "userAddress not provided" });
      return;
    }
    console.log("getUserNfts-userAddress:", userAddress);
    const userNfts = await model_getAllUserNfts(String(userAddress));

    res.status(200).json(userNfts);
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "400: owner should be a valid address or ENS name"
      ) {
        res.status(400).json({ message: "invalid address provided" });
        return;
      }
    }
    console.error("getUserNfts-error: ", error);
    res.status(500).json({ message: "something went wrong" });
  }
}

export { getUserNfts };
