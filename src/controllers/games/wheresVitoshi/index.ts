import { NextFunction, Request, Response } from "express";
import { wheresVitoshi } from "./model";
import {
  CompletedWheresVitoshiRecord,
  isWheresVitoshiGuessReq,
} from "../../../types/wheresVitoshi";
import { NoGameForContestant } from "../../../types/error";

export async function startWheresVitoshi(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const contestant: number = Number(req.body.contestant);
    const userAddress: string = req.body.userAddress;

    if (!contestant || !userAddress) {
      return res.status(400).json({ message: "user details missing" });
    }
    await wheresVitoshi.createTable();

    const gameAlreadyPlayedByContestant =
      await wheresVitoshi.getGamesByContestant(contestant);

    if (gameAlreadyPlayedByContestant) {
      res
        .status(400)
        .json({ message: "user and contestant have already played" });
      return;
    }
    const { createdGameId, img_num } =
      await wheresVitoshi.createGameAndGetGameId(userAddress, contestant);

    res.status(201).json({ wheresVitoshiGameId: createdGameId, img_num });
  } catch (e) {
    console.error("error startWheresVitoshi:", e);
    res.status(500).json({ message: "error starting WheresVitoshiGame" });
  }
}

export async function resetFunc(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // resetStopwatch();
    res.status(200).send("ok");
  } catch (e) {
    res.status(500).json(e);
  }
}

export async function guess(req: Request, res: Response, next: NextFunction) {
  try {
    const guessReq = req.body;

    console.log("guessReq:", guessReq);

    if (isWheresVitoshiGuessReq(guessReq)) {
      const guessRes = await wheresVitoshi.guess(guessReq);
      if (guessRes === "game already played or not found") {
        res.status(400).json({ message: "game already played or not found" });
      } else {
        const { playTime, isVitoshiFound } = guessRes;
        res.status(201).json({ isVitoshiFound, finalTime: playTime });
      }
    } else {
      res.status(400).json({ message: "Is not a where's vitoshi guess" });
    }
  } catch (e) {
    console.error(e, "wheresVitoshi-guess error");
    res.status(500).json();
  }
}

export async function getAllCompletedGames(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    await wheresVitoshi.createTable();
    // Get the userAddress from the query parameters
    const userAddress = req.query.userAddress as string;

    const completedGames = await wheresVitoshi.getAllCompletedGames();

    let userGames: CompletedWheresVitoshiRecord[] = [];

    // If userAddress is provided, retrieve the filtered records
    if (userAddress) {
      userGames = await wheresVitoshi.getCompletedGamesByUserAddress(
        userAddress
      );
    }

    // Create the response object with both arrays
    const response = userAddress
      ? {
          allRecords: completedGames,
          userRecords: userGames,
        }
      : {
          allRecords: completedGames,
        };

    res.status(200).json(response);
  } catch (e) {
    console.error("wheresVitoshi-getAllCompletedGames-error:", e);
    res.status(500).json({ message: "error getting wheres vitoshi scores" });
  }
}

export async function getUserScore(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const contestant = req.query.contestant;

  if (contestant === undefined || contestant === null) {
    res.status(400).json({ message: "contestant malformed" });
    return;
  }

  try {
    let userScore = await wheresVitoshi.getGamesByContestant(
      Number(contestant)
    );
    if (!userScore) {
      const noGameFoundForContestant: NoGameForContestant = {
        message: "no game found for contestant",
        game: "wheresVitoshi",
      };
      res.status(404).json({ ...noGameFoundForContestant });
      return;
    }
    const { guesses, play_time } = userScore;
    res.status(200).json({ guesses, playTime: play_time });
  } catch (e) {
    console.error("getUserScore:", e);
    res.status(500).json({ message: "error getting wheres vitoshi userScore" });
  }
}

export async function abandonGame(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const contestant: number = Number(req.body.contestant);
    const userAddress: string = req.body.userAddress;

    const gameId = await wheresVitoshi.getGameId(userAddress, contestant);
    if (!gameId) return res.status(400).json({ message: "game not found" });

    await wheresVitoshi.abandonGame(userAddress, gameId);
    res.status(200);
  } catch {
    res.status(500).json({ message: "error abandoning where's vit game" });
  }
}
