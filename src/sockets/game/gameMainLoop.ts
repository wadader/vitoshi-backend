import { socketIO } from "../socket";
import { createLaserFunction } from "./controllers/laserController";
import {
  movePlayerLeftFunction,
  movePlayerRightFunction,
} from "./controllers/playerController";
import { generateRandomEnemy, endGame } from "./controllers/enemyController";
import {
  PLAYER_STARTING_POSITION,
  MAP_DIMENSIONS,
  PLAYER_RATE_OF_MOVEMENT,
  LASER_RATE_OF_FIRE,
} from "./GAME_CONSTANTS";

import { allGamesObjectI } from "../types";
import { performance } from "perf_hooks";

export const allGamesObject: allGamesObjectI = {};

const gameSocket = socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  allGamesObject[socket.id] = {
    // create 2d array of NULLS with MAP_DIMENSIONS. Represents the game map
    gameMapGrid: Array.from(Array(MAP_DIMENSIONS.MAX_WIDTH), (_) =>
      Array(MAP_DIMENSIONS.MAX_HEIGHT).fill(null)
    ),
    lasersIndexObject: {
      lasersIndex: 0,
    },
    enemiesIndexObject: {
      enemiesIndex: 0,
    },
    scoreObject: {
      score: 0,
    },
    isGameActiveObj: {
      isGameActive: true,
    },
    gamePlayerPosition: {
      playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
      playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
    },
    socketId: socket.id,
    isFiringLaser: false,
    isMovingPlayer: false,
    startTime: performance.now(),
  };

  let enemyCreationDelay = 2000;

  // You might be wondering why I am accessing the gameProperties through the allGamesObject[socket.id], rather than creating variables for readability.
  // We want to delete these variables at the end of a game so multiple games don't take up all our memory.
  // By using/accessing only one variable, we can conveniently delete the allGamesObject[socket.id] property, and clear the game from memory.
  // There is probably a better way to do this, which I am looking for.

  allGamesObject[socket.id].gameMapGrid[
    allGamesObject[socket.id].gamePlayerPosition.playerCurrentX
  ][allGamesObject[socket.id].gamePlayerPosition.playerCurrentY] = {
    elementType: "player",
    elementIndex: 0,
    elementPosition: {
      x: allGamesObject[socket.id].gamePlayerPosition.playerCurrentX,
      y: allGamesObject[socket.id].gamePlayerPosition.playerCurrentY,
    },
    isActive: true,
  };

  socket.emit(
    "updatePlayerPosition",
    allGamesObject[socket.id].gamePlayerPosition
  );

  socket.on("movePlayerLeft", () => {
    if (allGamesObject[socket.id].isMovingPlayer) {
      return;
    } else {
      try {
        allGamesObject[socket.id].isMovingPlayer = true;
        setTimeout(() => {
          movePlayerLeftFunction(
            socket,
            allGamesObject[socket.id].gamePlayerPosition,
            allGamesObject[socket.id].gameMapGrid
          );
          allGamesObject[socket.id].isMovingPlayer = false;
        }, 1000 / PLAYER_RATE_OF_MOVEMENT);
      } catch (e) {
        console.log(e, "error moving player left");
      }
    }
  });

  socket.on("movePlayerRight", () => {
    if (allGamesObject[socket.id].isMovingPlayer) {
      return;
    } else {
      try {
        allGamesObject[socket.id].isMovingPlayer = true;
        movePlayerRightFunction(
          socket,
          allGamesObject[socket.id].gamePlayerPosition,
          allGamesObject[socket.id].gameMapGrid
        );

        setTimeout(() => {
          allGamesObject[socket.id].isMovingPlayer = false;
        }, 1000 / PLAYER_RATE_OF_MOVEMENT);
      } catch (e) {
        allGamesObject[socket.id].isMovingPlayer = false;

        console.log(e, "error moving player right");
      }
    }
  });

  socket.on("fireLaser", () => {
    if (allGamesObject[socket.id].isFiringLaser) {
      return;
    } else {
      try {
        allGamesObject[socket.id].isFiringLaser = true;
        createLaserFunction(
          socket,
          allGamesObject[socket.id].gamePlayerPosition,
          allGamesObject[socket.id].gameMapGrid,
          allGamesObject[socket.id].lasersIndexObject,
          allGamesObject[socket.id].scoreObject
        );
        setTimeout(() => {
          allGamesObject[socket.id].isFiringLaser = false;
        }, 1000 / LASER_RATE_OF_FIRE);
      } catch (e) {
        console.log(e, "error firing");
      }
    }
  });

  generateRandomEnemy(socket, enemyCreationDelay, allGamesObject[socket.id]);

  socket.on("disconnect", (reason) => {
    console.log("🔥: A user disconnected for reason:" + reason);
    if (allGamesObject[socket.id].isGameActiveObj.isGameActive) {
      endGame(allGamesObject[socket.id]);
    }
  });
});

export { gameSocket };
