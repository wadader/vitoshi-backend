import { NextFunction, Request, Response } from "express";
import { wordle } from "../../../model/wordle/wordle";
import { CompletedWordleRecord, Word } from "../../../types/wordle";
import {
  determineIfGuessIsValid,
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
    const contestant: number = Number(req.body.contestant);
    const userAddress: string = req.body.userAddress;
    const word: string =
      words_list[Math.floor(Math.random() * words_list.length)];

    let result = await wordle.getGamesByContestant(contestant);

    if (result == undefined) {
      if (typeof word == "string") {
        const { createdWordleId } = await wordle.createWordleAndGetWordleId(
          userAddress,
          String(word).toUpperCase(),
          contestant
        );
        res.status(201).json({
          status: true,
          wordleGameId: createdWordleId,
          time: Number(250) * 1000,
        });
        setTimeout(() => {
          wordle.abandonWordle(createdWordleId, userAddress);
        }, Number(env_Vars.Game.WORDLE_GAMETIME_SECONDS) * 1000);
        return;
      } else {
        res
          .status(201)
          .json({ status: false, message: "Word Is Not A String" });
        return;
      }
    } else {
      res
        .status(201)
        .json({ status: false, message: "Contestant Has Already Played" });
      return;
    }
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

    if (!determineIfGuessIsValid(word))
      return res.send({ status: false, message: "Word Not In The List" });

    if (!isWordType(user_word))
      return res
        .status(401)
        .json({ status: false, message: "Word in Incorrect Form" });

    const attemptRes = await wordle.checkIfUserWon(
      user_word,
      wordleId,
      userAddress
    );

    if (attemptRes.game_already_over)
      return res.status(200).send({ status: true, game_already_over: true });

    let update = await wordle.updateWordleRecord(
      wordleId,
      userAddress,
      attemptRes.user_won === true
    );

    if (update.updateSuccessful)
      return res.status(200).send({
        game_over: false,
        ...attemptRes,
      });

    return res.status(401).json({
      status: false,
      message: "Could Not Update Wordle Record",
      game_over: false,
    });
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

    if (!wordle_id || userAddress)
      return res.status(400).json({ message: "some details missing" });
    let result = await wordle.abandonWordle(wordle_id, userAddress);

    if (!result) return res.status(400).json({ message: "game already ended" });

    res.status(200).json({ ...result });
  } catch {
    res.status(500).json({ message: "error abandoning wordle game" });
  }
}

export async function getScore(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const contestant = Number(req.query.contestant);

    if (contestant === undefined || contestant === null) {
      res.status(400).json({ message: "contestant malformed" });
      return;
    }

    let contestantScore = await wordle.getGamesByContestant(contestant);

    if (!contestantScore) {
      const noGameFoundForContestant: NoGameForContestant = {
        message: "no game found for contestant",
        game: "wordle",
      };
      return res.status(404).json({ ...noGameFoundForContestant });
    }

    const { attempts, play_time } = contestantScore;
    res.status(200).json({ guesses: attempts, playTime: play_time });
  } catch (e) {
    console.error("wordle-getScore:", e);
    res.status(500).json({ message: "wordle-getScore error" });
  }
}

export async function getAllCompletedGames(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // Get the userAddress from the query parameters
    const userAddress = req.query.userAddress as string;

    const completedGames = await wordle.getAllCompletedGames();

    let userGames: CompletedWordleRecord[] = [];

    // If userAddress is provided, retrieve the filtered records
    if (userAddress) {
      userGames = await wordle.getCompletedGamesByUserAddress(userAddress);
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
