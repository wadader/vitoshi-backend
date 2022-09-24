import { socketIO } from "../socket";
import { createLaserFunction } from "./controllers/laserController";
import {
  movePlayerLeftFunction,
  movePlayerRightFunction,
} from "./controllers/playerController";
import { generateRandomEnemy } from "./controllers/enemyController";
import { PLAYER_STARTING_POSITION, MAP_DIMENSIONS } from "./GAME_CONSTANTS";

import {
  laserI,
  enemyI,
  gameMapType,
  isGeneratingEnemiesObjI,
} from "../types";

const gameSocket = socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  // create 2d array of NULLS with MAP_DIMENSIONS. Represents the game map
  const gameMapGrid: gameMapType = Array.from(
    Array(MAP_DIMENSIONS.MAX_WIDTH),
    (_) => Array(MAP_DIMENSIONS.MAX_HEIGHT).fill(null)
  );

  let gameLasersArr: laserI[] = [];

  let gameEnemiesArr: enemyI[] = [];

  let isGeneratingEnemiesObject: isGeneratingEnemiesObjI = {
    isGeneratingEnemies: true,
  };

  let selectedGamePlayerPosition = {
    playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
    playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
  };

  let enemyCreationDelay = 2000;

  gameMapGrid[selectedGamePlayerPosition.playerCurrentX][
    selectedGamePlayerPosition.playerCurrentY
  ] = {
    elementType: "player",
    elementIndex: 0,
    elementPosition: {
      x: selectedGamePlayerPosition.playerCurrentX,
      y: selectedGamePlayerPosition.playerCurrentY,
    },
    isActive: true,
  };

  socket.emit("updatePlayerPosition", selectedGamePlayerPosition);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(
      socket,
      selectedGamePlayerPosition,
      gameMapGrid
    );
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(
      socket,
      selectedGamePlayerPosition,
      gameMapGrid
    );
  });

  socket.on("fireLaser", () => {
    createLaserFunction(
      socket,
      selectedGamePlayerPosition,
      gameLasersArr,
      gameMapGrid,
      gameEnemiesArr
    );
  });

  generateRandomEnemy(
    socket,
    gameEnemiesArr,
    enemyCreationDelay,
    isGeneratingEnemiesObject,
    gameMapGrid
  );

  socket.on("disconnect", (reason) => {
    console.log("🔥: A user disconnected for reason:" + reason);
    isGeneratingEnemiesObject.isGeneratingEnemies = false;
  });
});

export { gameSocket };
