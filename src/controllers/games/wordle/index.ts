import { NextFunction, Request, Response } from "express";
import {
  CompletedWordleWithFilename,
  WordleGameStatus,
  WordleScoreObject,
  WordleStartResponse,
  guessIsValid,
} from "../../../types/wordle";
import { getRandomWord } from "./utils";
import { env_Vars } from "../../../config/config";
import { ERR_NO_PROFILE } from "../../../types/error";
import { image } from "../../../middleware/images/images";
import { wordle } from "../../../model/init";

export async function startWordle(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const userAddress: string = req.body.userAddress;

    // const gamesInPast = await wordle.getTimesGamePlayedToday(userAddress);
    // if (gamesInPast > env_Vars.Game.WORDLE_ATTEMPTS_PER_TIME_PERIOD)
    //   return res
    //     .status(400)
    //     .json({ gamesInPast, message: "Attempts in time period exceeded" });

    // const randomWord = "poppy";

    const { createdWordleId, startTime } = await wordle.createAndGetDetails(
      userAddress,
      getRandomWord()
    );

    const gameTimeInSeconds = env_Vars.Game.WORDLE_GAMETIME_SECONDS;

    const wordleStartRes: WordleStartResponse = {
      status: true,
      wordleGameId: createdWordleId,
      gameTimeInSeconds,
      startTime,
    };

    res.status(201).json(wordleStartRes);
    setTimeout(() => {
      wordle.abandonWordle(createdWordleId);
    }, Number(gameTimeInSeconds) * 1000);
    return;
  } catch (err) {
    console.error("error startWordle:", err);
    if (err instanceof Error) {
      if (err.name === ERR_NO_PROFILE)
        return res
          .status(400)
          .json({ message: "no profile created for this address" });
    }

    res.status(500).json({ message: "error starting WordleGame" });
  }
}

export async function getGamesPlayedToday(req: Request, res: Response) {
  try {
    const userAddress = req.body.userAddress;

    if (!userAddress) {
      return res
        .status(400)
        .json({ message: "user address malformed or not provided" });
    }

    const gamesPlayedToday = await wordle.getTimesGamePlayedToday(
      String(userAddress)
    );

    return res.status(200).json({
      gamesPlayedToday,
      limitPerTimePeriod: env_Vars.Game.WORDLE_ATTEMPTS_PER_TIME_PERIOD,
    });
  } catch (e) {
    console.error("getAttemptsInPastHours:", e);
    res.status(500).json({ message: "error starting WordleGame" });
  }
}

export async function validateWordle(
  wordleId: number,
  _scoreObj: WordleScoreObject,
  res: Response
): Promise<
  { isValid: true; attemptAnswer: WordleGameStatus } | { isValid: false }
> {
  try {
    const { word, user_word_arr } = _scoreObj;

    if (!guessIsValid(word)) {
      res.status(400).send({ status: false, message: "Word Not In The List" });
      return { isValid: false };
    }

    const misplacedLetters: string[] = [];
    const correctLetters: string[] = [];

    const attemptAnswer = await wordle.checkGameStatus(
      user_word_arr,
      wordleId,
      misplacedLetters,
      correctLetters
    );

    if (attemptAnswer.game_already_over) {
      res.status(400).send({
        status: true,
        game_already_over: true,
        message: "The Game Has Already Ended",
      });
      return { isValid: false };
    }

    return { isValid: true, attemptAnswer };
  } catch (e) {
    console.error("Wordle-guess error:", e);
    res.status(500).json({ status: false, message: "Could Not Continue" });
    return { isValid: false };
  }
}

export async function attemptWord(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user_word_arr = req.body.user_word_arr;
    const word = req.body.word as string;
    const wordleId = Number(req.body.wordleId);

    if (
      !user_word_arr ||
      !word ||
      !wordleId ||
      !Number(wordleId) ||
      !Array.isArray(user_word_arr)
    )
      return res
        .status(400)
        .json({ message: "attempt body missing required elements" });

    const scoreObj: WordleScoreObject = {
      word,
      user_word_arr,
    };

    const validateWordleResult = await validateWordle(wordleId, scoreObj, res);

    if (!validateWordleResult.isValid) return;

    const attemptAnswer = validateWordleResult.attemptAnswer;

    playWord(wordleId, scoreObj, attemptAnswer, res);
  } catch (e) {
    console.error("Wordle-guess error:", e);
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

    if (!wordle_id || !userAddress)
      return res.status(400).json({ message: "some details missing" });
    let result = await wordle.abandonWordle(wordle_id);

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

    const [completedGames, user_count] = await wordle.getCompletedGames(
      timeFrame
    );

    const completedGamesWithFilename: CompletedWordleWithFilename[] =
      completedGames.map((completedGame) => {
        const { pfp_location, ...withFilename } = completedGame;

        return {
          ...withFilename,
          score: completedGame.normalized_score.toFixed(0),
          pfp_filename: image.getFilenameFromLocation(pfp_location),
        };
      });

    let userGamesWithFilename: CompletedWordleWithFilename[] = [];

    // If userAddress is provided, retrieve the filtered records
    if (userAddress) {
      const userGames = await wordle.getCompletedGamesByUserAddress(
        userAddress,
        timeFrame
      );

      userGamesWithFilename = userGames.map((userGame) => {
        const { pfp_location, ...withFilename } = userGame;

        return {
          score: userGame.normalized_score.toFixed(0),
          ...withFilename,
          pfp_filename: image.getFilenameFromLocation(pfp_location),
        };
      });
    }

    // Create the response object with both arrays
    const response = userAddress
      ? {
          allRecords: completedGamesWithFilename,
          userRecords: userGamesWithFilename,
          userCount: user_count.user_count,
        }
      : {
          allRecords: completedGamesWithFilename,
          userCount: user_count.user_count,
        };

    res.status(200).json(response);
  } catch (e) {
    console.error("wordle-getScores-error:", e);
    res.status(500).json({ message: "error getting wordles scores" });
  }
}

export async function getHighScoresBetweenDays(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { startDate, endDate } = req.params;
    const { limit } = req.query;

    if (!startDate || !endDate)
      return res.status(400).json({ message: "dates missing" });

    const highScores = await wordle.getScoresInRange(
      startDate,
      endDate,
      Number(limit)
    );

    res.status(200).json(highScores);
  } catch (e) {
    if (e instanceof Error) {
      const invalidDate =
        'Invalid date format. Dates should be in the format "YYYY-MM-DD"';

      const endDateNotGreater = "endDate must be greater than startDate";

      if (e.message === invalidDate)
        return res.status(400).json({
          message: invalidDate,
        });
      if (e.message === endDateNotGreater)
        return res.status(400).json({
          message: endDateNotGreater,
        });
    }
    console.error("wordle-getScores-error:", e);
    res.status(500).json({ message: "error getting wordle scores" });
  }
}

export async function playWord(
  wordleId: number,
  scoreObject: WordleScoreObject,
  attemptAnswer: WordleGameStatus,
  res: Response
) {
  try {
    const numberOfAttempts = attemptAnswer.attempts;

    const { word } = scoreObject;

    let update = await wordle.updateWordleRecord(
      wordleId,
      attemptAnswer.user_won === true,
      numberOfAttempts
    );

    if (update.updateSuccessful) {
      const responseArr = attemptAnswer.responseArr;
      if (responseArr) {
        const sanitizedResponseArr = await wordle.removeInWordDuplicates(
          { wordleId, attemptedWord: word },
          responseArr
        );

        if (update.did_user_lose) {
          return res.status(200).send({
            did_user_lose: true,
            did_user_win: false,
            responseArr: sanitizedResponseArr,
          });
        }

        if (attemptAnswer.user_won) {
          const normalizedScore = await wordle.getNormalizedScore(wordleId);
          const score =
            (normalizedScore && normalizedScore.toFixed(0)) || undefined;
          return res.status(200).send({
            did_user_lose: false,
            did_user_win: true,
            play_time: update.play_time,
            score,
            numberOfAttempts: numberOfAttempts + 1,
            responseArr: sanitizedResponseArr,
          });
        }

        return res.status(200).send({
          did_user_lose: false,
          did_user_win: false,
          responseArr: sanitizedResponseArr,
        });
      }
    } else throw "Could Not Update Wordle Record";
  } catch (e) {
    console.error("Wordle-guess error:", e);
    res.status(500).json({ status: false, message: "Could Not Continue" });
  }
}
