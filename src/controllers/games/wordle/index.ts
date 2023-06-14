import { NextFunction, Request, Response } from "express";
import { wordle } from "../../../model/wordle/wordle";
import { Word } from "../../../types/wordle";
import {
  determineIfGuessIsValid,
  determineIfWordTypeCorrect as isWordType,
  words_list,
} from "./utils";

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
    await wordle.createTable();
    // console.log(contestant, "dsd");
    let result = await wordle.getGamesByContestant(contestant);
    // console.log(result)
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
          // Call the function to end the game and display results
          wordle.endGame(createdWordleId);
          console.log("game end called");
        }, Number(process.env.WORDLE_GAMETIME_SECONDS) * 1000);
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

export async function attempWord(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user_word: Word[] = req.body.user_word;
    const word: string = req.body.word;
    const wordleId: number = req.body.wordleId;
    // console.log(user_word, wordleId, word);
    if (!determineIfGuessIsValid(word)) {
      res.send({ status: false, message: "Word Not In The List" });
    } else {
      if (isWordType(user_word)) {
        const attemptRes = await wordle.checkIfUserWon(user_word, wordleId);
        if (!attemptRes.game_over) {
          // console.log(attemptRes, "dasd");
          let updateWordleRecord = await wordle.updateWordleRecord(
            wordleId,
            attemptRes.user_won
          );
          if (updateWordleRecord.status) {
            res.status(200).send({
              ...attemptRes,
              game_over: false,
            });
          } else {
            res.status(401).json({
              status: false,
              message: "Could Not Update Wordle Record",
              game_over: false,
            });
          }
        } else {
          res.status(200).send({ status: true, game_over: true });
        }
      } else {
        res
          .status(401)
          .json({ status: false, message: "Word in Incorrect Form" });
      }
    }
  } catch (e) {
    console.error(e, "Wordle-guess error");
    res.status(500).json({ status: false, message: "Could Not Continue" });
  }
}

export async function getAllCompletedGames(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const completedGames = await wordle.getAllCompletedWordles();
    res.status(200).json({ completedGames });
  } catch {
    res.status(500).json({ message: "error getting wordle scores" });
  }
}

export async function abandonGame(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    console.log("abandon game called", req.body.wordle_id);
    const wordle_id: number = Number(req.body.wordle_id);
    let result = await wordle.abandonWordle(wordle_id);
    // console.log(result, "dasd");
    res.status(200).json({ ...result });
  } catch {
    res.status(500).json({ message: "error abandoning wordle game" });
  }
}

export async function getScoreData(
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

    let record = await wordle.getScoreByContestant(contestant);
    // console.log(record);
    res.status(200).json({
      score: {
        ...record,
      },
    });
  } catch {
    res.status(500).json({ message: "error abandoning wordle game" });
  }
}
