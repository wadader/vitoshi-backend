import { socketIO } from "../socket";
import { createLaserFunction } from "./controllers/laserController";
import {
  movePlayerLeftFunction,
  movePlayerRightFunction,
} from "./controllers/playerController";
import { generateRandomEnemy } from "./controllers/enemyController";
import { PLAYER_STARTING_POSITION, MAP_DIMENSIONS } from "./GAME_CONSTANTS";

import {
  enemiesIndexObjectI,
  gameMapType,
  isGeneratingEnemiesObjI,
  lasersIndexObjectI,
  scoreObjectI,
} from "../types";

const gameSocket = socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  // create 2d array of NULLS with MAP_DIMENSIONS. Represents the game map
  const gameMapGrid: gameMapType = Array.from(
    Array(MAP_DIMENSIONS.MAX_WIDTH),
    (_) => Array(MAP_DIMENSIONS.MAX_HEIGHT).fill(null)
  );

  let lasersIndexObject: lasersIndexObjectI = {
    lasersIndex: 0,
  };

  let enemiesIndexObject: enemiesIndexObjectI = {
    enemiesIndex: 0,
  };

  let scoreObject: scoreObjectI = {
    score: 0,
  };

  let isGeneratingEnemiesObject: isGeneratingEnemiesObjI = {
    isGeneratingEnemies: true,
  };

  let gamePlayerPosition = {
    playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
    playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
  };

  let enemyCreationDelay = 2000;

  gameMapGrid[gamePlayerPosition.playerCurrentX][
    gamePlayerPosition.playerCurrentY
  ] = {
    elementType: "player",
    elementIndex: 0,
    elementPosition: {
      x: gamePlayerPosition.playerCurrentX,
      y: gamePlayerPosition.playerCurrentY,
    },
    isActive: true,
  };

  socket.emit("updatePlayerPosition", gamePlayerPosition);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(socket, gamePlayerPosition, gameMapGrid);
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(socket, gamePlayerPosition, gameMapGrid);
  });

  socket.on("fireLaser", () => {
    createLaserFunction(
      socket,
      gamePlayerPosition,
      gameMapGrid,
      lasersIndexObject,
      scoreObject
    );
  });

  generateRandomEnemy(
    socket,
    enemyCreationDelay,
    enemiesIndexObject,
    isGeneratingEnemiesObject,
    gameMapGrid,
    scoreObject
  );

  socket.on("disconnect", (reason) => {
    console.log("🔥: A user disconnected for reason:" + reason);
    isGeneratingEnemiesObject.isGeneratingEnemies = false;
  });
});

export { gameSocket };
