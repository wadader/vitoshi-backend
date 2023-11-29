import { Request, Response } from "express";

import { NoGameForContestant } from "../../../types/error";
import { Tetris } from "../../../model/tetris/tetris";
import { Grid } from "../../../types/tetris";
import { Tetris_Server, Tetris_Socket } from "../../../types/tetris_socket";

const GRID_WIDTH = 10;
const GRID_HEIGHT = 20;

const STARTING_GAME_TICK_TIME = 400;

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

export async function startGame(gameId: number, socket: Tetris_Socket) {
  try {
    const updatedGrid = tetris.generateTetrominoAndGetUpdatedGrid(gameId);

    tetris.gameIdToTickSpeed.set(gameId, STARTING_GAME_TICK_TIME);
    tetris.gameIdToActions.set(gameId, []);

    socket.emit("tetris:update", updatedGrid);

    gameTick(gameId, socket);
  } catch (e) {
    console.error("startGame-error:", e);
  }
}

export async function queueMoveRight(gameId: number) {
  try {
    const currentQueuedActions = tetris.gameIdToActions.get(gameId);
    if (!currentQueuedActions) throw "game id for queueRotate invalid";
    currentQueuedActions.push("moveRight");
  } catch (e) {
    console.error("queueMoveRight-error:", e);
  }
}

export async function queueMoveLeft(gameId: number) {
  try {
    const currentQueuedActions = tetris.gameIdToActions.get(gameId);
    if (!currentQueuedActions) throw "game id for queueRotate invalid";
    currentQueuedActions.push("moveLeft");
  } catch (e) {
    console.error("queueMoveLeft-error:", e);
  }
}

export async function queueRotate(gameId: number) {
  try {
    const currentQueuedActions = tetris.gameIdToActions.get(gameId);
    if (!currentQueuedActions) throw "game id for queueRotate invalid";
    currentQueuedActions.push("rotate");
  } catch (e) {
    console.error("queueRotate-error:", e);
  }
}

let i = 0;

async function gameTick(gameId: number, socket: Tetris_Socket) {
  try {
    let updatedTetrisGrid: Grid | undefined;
    const baseTickSpeed = tetris.gameIdToTickSpeed.get(gameId);
    const actionsQueue = tetris.gameIdToActions.get(gameId);
    if (baseTickSpeed === undefined || !actionsQueue)
      throw "game id for tick invalid";

    let action = actionsQueue.shift();
    if (action === "rotate") {
      let rotationResult = tetris.rotateActiveTetrimino(gameId);
      if (rotationResult !== "invalid rotation")
        updatedTetrisGrid = rotationResult;
    }

    if (action === "moveLeft") {
      let moveResult = tetris.moveActiveTetrominoAndUpdateGrid(gameId, "left");
      if (moveResult !== "cannotMoveSideways") updatedTetrisGrid = moveResult;
    }

    if (action === "moveRight") {
      let moveResult = tetris.moveActiveTetrominoAndUpdateGrid(gameId, "right");
      if (moveResult !== "cannotMoveSideways") updatedTetrisGrid = moveResult;
    }

    if (i % 2 === 0 && i < 9) {
      let softDropResult = tetris.softDrop(gameId);
      if (softDropResult === "cannotMoveDown") {
        console.log("cannot move down");
        updatedTetrisGrid = tetris.generateTetrominoAndGetUpdatedGrid(gameId);
      } else updatedTetrisGrid = softDropResult;
    }

    if (updatedTetrisGrid) socket.emit("tetris:update", updatedTetrisGrid);

    i++;

    setTimeout(() => gameTick(gameId, socket), baseTickSpeed);
  } catch (error) {
    console.error("Error in game tick:", error);
  }
}
