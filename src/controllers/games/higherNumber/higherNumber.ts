import { NextFunction, Request, Response } from "express";
import { isHigherNumberPlayRequest } from "../../../types/higherNumber";
import { higherNumber } from "../../../model/higerNumber.ts/higerNumber";

export async function play(req: Request, res: Response, next: NextFunction) {
  try {
    if (!isHigherNumberPlayRequest(req.body))
      return res
        .status(400)
        .json({ message: "higher number play request incorrectly formatted" });

    const { higherNumberId, submittedNumber, userAddress } = req.body;

    const isMatchingPlayer = await higherNumber.isMatchingPlayer(
      higherNumberId,
      userAddress
    );

    if (!isMatchingPlayer)
      return res.status(400).json({ message: "not player for game" });

    const hasAlreadyPlayed = await higherNumber.hasAlreadyPlayed(
      higherNumberId
    );

    if (hasAlreadyPlayed) return res.status(400).json("has already played");

    await higherNumber.play(higherNumberId, submittedNumber);

    const submittedNumbersObj =
      await higherNumber.getSubmittedNumbersForSameGame(higherNumberId);

    if (!submittedNumbersObj || !submittedNumbersObj.haveAllPlayersPlayed) {
      return res.status(200).json({ success: true, hasEveryonePlayed: false });
    }

    const { haveAllPlayersPlayed, submittedNumbersArr } = submittedNumbersObj;

    if (haveAllPlayersPlayed) {
      const winnerId = await higherNumber.declareWinner(submittedNumbersArr);

      return res
        .status(200)
        .json({ success: true, hasEveryonePlayed: true, winner: winnerId });
    }
  } catch (e) {
    console.error("highernumber play- error:", e);
    res.status(500).json({ status: false, message: "Could Not Continue" });
  }
}

export async function getNumbers(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const higherNumberId = req.body.id as unknown;

    if (typeof higherNumberId !== "number")
      return res.status(400).json({ message: "invalid number" });

    const higherNumbers = await higherNumber.getSubmittedNumbersForSameGame(
      higherNumberId
    );

    return res.status(200).json({ success: true, higherNumbers });
  } catch (e) {
    console.error("highernumber getNumbers- error:", e);
    res.status(500).json({ status: false, message: "Could Not Continue" });
  }
}
