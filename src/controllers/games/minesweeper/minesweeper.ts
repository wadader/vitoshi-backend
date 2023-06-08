import { NextFunction, Request, Response } from "express";
import { Minesweeper } from "../../../model/minesweeper/minesweeper";
import { NoGameForContestant } from "../../../types/error";
import {
  Board,
  CompletedMinesweeperRecord,
  isCoords,
  isFlagZoneArgs,
} from "../../../types/minesweeper";

export const minesweeper = new Minesweeper();

export const getScore = async (req: Request, res: Response) => {
  try {
    const contestant = req.query.contestant;

    if (contestant === undefined || contestant === null)
      return res.status(400).json({ message: "contestant missing" });

    const gameScore = await minesweeper.getScoreForContestant(
      Number(contestant)
    );

    if (!gameScore) {
      const noGameFoundForContestant: NoGameForContestant = {
        message: "no game found for contestant",
        game: "minesweeper",
      };
      res.status(404).json({ ...noGameFoundForContestant });
      return;
    }

    res
      .status(200)
      .json({ score: gameScore.score, playTime: gameScore.play_time });
  } catch (e) {
    console.log(e, "error");
    res.status(500).json({});
  }
};

export const getAllScores = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await minesweeper.createTable();

    // Get the userAddress from the query parameters
    const userAddress = req.query.userAddress as string;

    // Retrieve all Minesweeper game scores
    const allMinesweeperScores = await minesweeper.getAllScoresFunc();

    let userRecords: CompletedMinesweeperRecord[] = [];

    // If userAddress is provided, retrieve the filtered records
    if (userAddress) {
      userRecords = await minesweeper.getUserScoresFunc(userAddress);
    }

    // Create the response object with both arrays
    const response = userAddress
      ? {
          allRecords: allMinesweeperScores,
          userRecords: userRecords,
        }
      : {
          allRecords: allMinesweeperScores,
        };

    res.status(200).json(response);
  } catch (e) {
    console.error("getAllScores-error:", e);
    res.status(500).json({ error: "error getting scores" });
  }
};

export const startGame = async (req: Request, res: Response) => {
  try {
    const contestant = Number(req.body.contestant);
    const userAddress = req.body.userAddress;

    const minesweeperScore = await minesweeper.getScoreForContestant(
      contestant
    );
    if (minesweeperScore !== undefined) {
      res.status(400).json({
        status: false,
        message: "contestant already played minesweeper",
      });
      return;
    }

    await minesweeper.startGame(contestant, userAddress);

    res.status(200).json({
      status: true,
      message: "game started",
    });
  } catch (e) {
    console.error("Error starting game:", e);
    res.status(500).json({
      status: false,
      message: "error starting game",
    });
  }
};

export const flagZone = async (req: Request, res: Response) => {
  try {
    const contestant = Number(req.body.contestant);
    const userAddress = req.body.userAddress;
    const flag = req.body.flag;

    if (
      !contestant ||
      !userAddress ||
      !flag ||
      typeof userAddress !== "string"
    ) {
      return res.status(400).json({ message: "game or user details missing" });
    }

    if (!isFlagZoneArgs(flag)) {
      return res.status(400).json({ message: "game details malformed" });
    }

    const flagZoneResponse = await minesweeper.flagZone(
      flag,
      contestant,
      userAddress
    );

    if (flagZoneResponse === "Game already ended") {
      return res.status(400).json({ message: "Game has already ended" });
    }

    if (flagZoneResponse === "Game not started") {
      return res.status(400).json({ message: "Game has not started" });
    }

    if (flagZoneResponse === "Already pressed") {
      return res
        .status(400)
        .json({ message: "That coordinate already pressed" });
    }

    if ("win" in flagZoneResponse)
      return res.status(200).json({
        status: true,
        player_board: flagZoneResponse.playerBoard,
        win: flagZoneResponse.win,
        score: flagZoneResponse.score,
        play_time: flagZoneResponse.play_time,
      });

    res.status(200).json({
      status: true,
      player_board: flagZoneResponse,
    });
  } catch (e) {
    console.error("Error starting game:", e);
    res.status(500).json({
      status: false,
      message: "error flagging zone",
    });
  }
};

export const clickZone = async (req: Request, res: Response) => {
  try {
    const contestant = Number(req.body.contestant);
    const userAddress = req.body.userAddress;
    const coords = req.body.coords;

    if (
      !contestant ||
      !userAddress ||
      typeof userAddress !== "string" ||
      !coords ||
      !isCoords(coords)
    ) {
      return res.status(400).json({ message: "game or user details missing" });
    }

    const isGameRunning = await minesweeper.isGameRunning(
      contestant,
      userAddress
    );

    if (!isGameRunning)
      return res.status(400).json({ message: "game is not running" });

    const clickZoneResponse = await minesweeper.clickZone(
      contestant,
      userAddress,
      coords
    );

    if (clickZoneResponse === "Game already ended") {
      return res.status(400).json({ message: "Game has already ended" });
    }

    if (clickZoneResponse === "Game not started") {
      return res.status(400).json({ message: "Game has not started" });
    }

    if (clickZoneResponse === "Already pressed") {
      return res
        .status(400)
        .json({ message: "That coordinate already pressed" });
    }

    if ("win" in clickZoneResponse) {
      return res.status(200).json({
        player_board: clickZoneResponse.playerBoard,
        win: clickZoneResponse.win,
        score: clickZoneResponse.score,
        play_time: clickZoneResponse.play_time,
      });
    }

    if ("lose" in clickZoneResponse) {
      return res.status(200).json({
        player_board: clickZoneResponse.playerBoard,
        lose: clickZoneResponse.lose,
        score: clickZoneResponse.score,
        play_time: clickZoneResponse.play_time,
      });
    }

    res.status(200).json({
      player_board: clickZoneResponse,
    });
  } catch (e) {
    console.error("Error starting game:", e);
    res.status(500).json({
      status: false,
      message: "error clicking zone",
    });
  }
};

export const abandon = async (req: Request, res: Response) => {
  try {
    const contestant = Number(req.body.contestant);
    const userAddress = req.body.userAddress;

    if (!contestant || !userAddress || typeof userAddress !== "string") {
      return res.status(400).json({ message: "game or user details missing" });
    }

    const isGameRunning = await minesweeper.isGameRunning(
      contestant,
      userAddress
    );

    if (!isGameRunning)
      return res.status(400).json({ message: "game is not running" });

    const isAbandonSuccessful = await minesweeper.abandon(
      userAddress,
      contestant
    );

    if (isAbandonSuccessful)
      return res.status(200).json({
        status: true,
        message: "minesweeper abandoned",
      });

    return res.status(200).json({
      status: false,
      message: "minesweeper abandon failed",
    });
  } catch (e) {
    console.error("Error starting game:", e);
    res.status(500).json({
      status: false,
      message: "error clicking zone",
    });
  }
};
