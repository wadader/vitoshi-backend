import { NextFunction, Request, Response } from "express";
import { wordle } from "../../../model/wordle/wordle";
import { CompletedWordleRecord, Word } from "../../../types/wordle";
import {
  guessIsValid,
  determineIfWordTypeCorrect as isWordType,
  words_list,
} from "./utils";
import { NoGameForContestant } from "../../../types/error";
import { env_Vars } from "../../../config/config";

export async function startWordle(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userAddress: string = req.body.userAddress;

    const gamesInPast = await wordle.howManyGamesInThePast_X_Hours(
      userAddress,
      env_Vars.Game.WORLDE_TIME_PERIOD_IN_HOURS
    );
    if (gamesInPast > env_Vars.Game.WORDLE_ATTEMPTS_PER_TIME_PERIOD)
      return res
        .status(400)
        .json({ gamesInPast, message: "Attempts in time period exceeded" });

    const word = words_list[Math.floor(Math.random() * words_list.length)];

    const { createdWordleId } = await wordle.createWordleAndGetWordleId(
      userAddress,
      String(word).toUpperCase()
    );

    const gameTimeInSeconds = env_Vars.Game.WORDLE_GAMETIME_SECONDS;
    res.status(201).json({
      status: true,
      wordleGameId: createdWordleId,
      gameTimeInSeconds,
    });
    setTimeout(() => {
      wordle.abandonWordle(createdWordleId, userAddress);
    }, Number(gameTimeInSeconds) * 1000);
    return;
  } catch (e) {
    console.error("error startWordle:", e);
    res.status(500).json({ message: "error starting WordleGame" });
  }
}

export async function getAttemptsInPastHours(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userAddress = req.body.userAddress;

    if (!userAddress) {
      return res
        .status(400)
        .json({ message: "user address malformed or not provided" });
    }

    const gamesInPast = await wordle.howManyGamesInThePast_X_Hours(
      String(userAddress),
      env_Vars.Game.WORLDE_TIME_PERIOD_IN_HOURS
    );

    return res.status(200).json({
      gamesInPast,
      limitPerTimePeriod: env_Vars.Game.WORDLE_ATTEMPTS_PER_TIME_PERIOD,
    });
  } catch (e) {
    console.error("error startWordle:", e);
    res.status(500).json({ message: "error starting WordleGame" });
  }
}

export async function attemptWord(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user_word = req.body.user_word;
    const word = req.body.word;
    const wordleId = req.body.wordleId;
    const userAddress = req.body.userAddress;

    if (!user_word || !word || !wordleId || !Array.isArray(user_word))
      return res
        .status(400)
        .json({ message: "attempt body missing required elements" });

    if (!guessIsValid(word))
      return res
        .status(400)
        .send({ status: false, message: "Word Not In The List" });

    if (!isWordType(user_word))
      return res
        .status(400)
        .json({ status: false, message: "Word in Incorrect Form" });

    const misplacedLetters: string[] = [];
    const correctLetters: string[] = [];

    const attemptRes = await wordle.checkGameStatus(
      user_word,
      wordleId,
      userAddress,
      misplacedLetters,
      correctLetters
    );

    if (attemptRes.game_already_over)
      return res.status(400).send({
        status: true,
        game_already_over: true,
        message: "The Game Has Already Ended",
      });

    const numberOfAttempts = attemptRes.attempts;

    let update = await wordle.updateWordleRecord(
      wordleId,
      userAddress,
      attemptRes.user_won === true,
      numberOfAttempts
    );

    if (update.updateSuccessful) {
      if (update.did_user_lose) {
        return res.status(200).send({
          did_user_lose: true,
          did_user_win: attemptRes.user_won,
          responseArr: attemptRes.responseArr,
        });
      }
      return res.status(200).send({
        did_user_lose: false,
        did_user_win: attemptRes.user_won,
        play_time: update.play_time,
        responseArr: attemptRes.responseArr,
      });
    }

    throw "Could Not Update Wordle Record";
  } catch (e) {
    console.error(e, "Wordle-guess error");
    res.status(500).json({ status: false, message: "Could Not Continue" });
  }
}

export async function abandonGame(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const wordle_id: number = Number(req.body.wordle_id);
    const userAddress = req.body.userAddress;
    console.log(
      `worlde abandon called for id:${wordle_id}, userAddress:${userAddress}`
    );

    if (!wordle_id || userAddress)
      return res.status(400).json({ message: "some details missing" });
    let result = await wordle.abandonWordle(wordle_id, userAddress);

    if (!result) return res.status(400).json({ message: "game already ended" });

    res.status(200).json({ ...result });
  } catch {
    res.status(500).json({ message: "error abandoning wordle game" });
  }
}

export async function getScores(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const timeFrame = req.params.timeFrame as unknown;

    if (timeFrame !== "weekly" && timeFrame !== "daily" && timeFrame !== "all")
      return res.status(400).json({ message: "time frame not identified" });

    // Get the userAddress from the query parameters
    const userAddress = req.query.userAddress as string;

    const completedGames = await wordle.getAllCompletedGames(timeFrame);

    let userGames: CompletedWordleRecord[] = [];

    // If userAddress is provided, retrieve the filtered records
    if (userAddress) {
      userGames = await wordle.getCompletedGamesByUserAddress(
        userAddress,
        timeFrame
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
    console.error("wordle-getAllCompletedGames-error:", e);
    res.status(500).json({ message: "error getting wordlea ll scores" });
  }
}
