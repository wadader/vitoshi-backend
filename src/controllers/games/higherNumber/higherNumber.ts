import { Response } from "express";
import { higherNumber } from "../../../model/higerNumber.ts/higerNumber";
import { HigherNumberScoreObject } from "../../../types/higherNumber";

export async function validateHigherNumber(
  _higherNumberId: number,
  _userAddress: string,
  _res: Response
): Promise<boolean> {
  try {
    const isMatchingPlayer = await higherNumber.isMatchingPlayer(
      _higherNumberId,
      _userAddress
    );

    if (!isMatchingPlayer) {
      _res.status(400).json({ message: "not player for game" });
      return false;
    }

    const hasAlreadyPlayed = await higherNumber.hasAlreadyPlayed(
      _higherNumberId
    );

    if (hasAlreadyPlayed) {
      _res.status(400).json("has already played");
      return false;
    }

    return true;
  } catch (e) {
    console.error("validateHigherNumber-error:", e);
    throw e;
  }
}

export async function playHigherNumber(
  _higherNumberId: number,
  _scoreObj: HigherNumberScoreObject,
  _userAddress: string,
  _res: Response
) {
  try {
    await higherNumber.play(_higherNumberId, _scoreObj.submittedNumber);
  } catch (e) {
    console.error("highernumber play- error:", e);
    throw e;
  }
}
