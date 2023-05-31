import { Request, Response } from "express";

import { NoGameForContestant } from "../../../types/error";
import { Tetris } from "../../../model/tetris/tetris";
import { TypedIo, TypedSocket } from "../../../types/socket";
import { TetrisGrid } from "../../../types/tetris";

const GRID_WIDTH = 10;
const GRID_HEIGHT = 20;

const STARTING_GAME_TICK_TIME = 1500;

export const tetris = new Tetris(GRID_HEIGHT, GRID_WIDTH);

// Function to handle the start Tetris request
export async function startTetrisRequest(req: Request, res: Response) {
  try {
    const { contestant, userAddress } = req.body;

    if (!contestant || !userAddress) {
      return res.status(400).json({
        message: "Contestant and user address are required.",
      });
    }

    const score = await tetris.getScoreForContestant(contestant);

    if (score)
      return res.status(400).json({
        alreadyPlayed: true,
        game: "tetris",
        message: "This contestant has already played this round.",
      });

    const { gameId, gameIdentifier } = await tetris.startAndGetId(
      userAddress,
      contestant
    );

    res.status(201).json({ gameId, gameIdentifier, succeeded: true });
  } catch (error) {
    console.error("Error starting Tetris game:", error);
    res.status(500).json({ message: "Internal server error." });
  }
}

export const getTetrisScoreEndpoint = async (req: Request, res: Response) => {
  try {
    const contestant = req.query.contestant;

    if (contestant === undefined || contestant === null)
      return res.status(400).json({ message: "contestant missing" });
    const tetrisGameScore = await tetris.getScoreForContestant(
      Number(contestant)
    );

    if (!tetrisGameScore) {
      const noGameFoundForContestant: NoGameForContestant = {
        message: "no game found for contestant",
        game: "tetris",
      };
      res.status(404).json({ ...noGameFoundForContestant });
      return;
    }

    res.status(200).json({ score: tetrisGameScore.total_score });
  } catch (e) {
    console.log(e, "error");
    res.status(500).json({});
  }
};

export async function startGame(gameId: number, socket: TypedSocket) {
  let tickTimer = tetris.gameIdToTickTimerMap.get(gameId);
  if (tickTimer !== undefined) {
    console.error(
      "A game is already in progress. Please stop the current game before starting a new one."
    );
    return;
  }

  const updatedGrid = await tetris.generateTetrominoAndGetUpdatedGrid(gameId);

  tetris.gameIdToTickSpeedMap.set(gameId, STARTING_GAME_TICK_TIME);

  socket.emit("tetris:update", updatedGrid);

  tetris.gameIdToTickTimerMap.set(
    gameId,
    setInterval(
      () => gameTick(gameId, socket),
      tetris.gameIdToTickSpeedMap.get(gameId)
    )
  );
}

async function gameTick(gameId: number, socket: TypedSocket) {
  try {
    const canMoveDown = await tetris.canTetrominoMoveDown(gameId);

    console.log("gameid:", gameId, "-canMoveDown:", canMoveDown);

    let updatedTetrisGrid: TetrisGrid;

    if (canMoveDown) {
      let softDropResult = await tetris.softDrop(gameId);
      if (!softDropResult) return;
      updatedTetrisGrid = softDropResult;
    } else {
      updatedTetrisGrid = await tetris.generateTetrominoAndGetUpdatedGrid(
        gameId
      );
    }

    socket.emit("tetris:update", updatedTetrisGrid);
  } catch (error) {
    console.error("Error in game tick:", error);
    clearInterval(tetris.gameIdToTickTimerMap.get(gameId)); // Stop the game in case of an error
  }
}
