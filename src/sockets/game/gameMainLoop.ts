import { socketIO } from "../socket";
import { createLaserFunction } from "./controllers/laserController";
import {
  movePlayerLeftFunction,
  movePlayerRightFunction,
} from "./controllers/playerController";
import {
  generateRandomEnemy,
  destroyEnemyFunc,
} from "./controllers/enemiesController";
import { PLAYER_STARTING_POSITION, MAP_DIMENSIONS } from "./GAME_CONSTANTS";

import {
  laserPositionI,
  //   playerPositionI,
  enemyPositionI,
  //   gameElement,
  gameMapType,
  isGeneratingEnemiesObjI,
} from "../types";

const gameSocket = socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  // create 2d array of NULLS with MAP_DIMENSIONS. Represents the game map
  let selectedGameMapArr: gameMapType = Array.from(
    Array(MAP_DIMENSIONS.MAX_WIDTH),
    (_) => Array(MAP_DIMENSIONS.MAX_HEIGHT).fill(null)
  );

  let selectedGameLasersArr: laserPositionI[] = [];

  let selectedGameEnemiesArr: enemyPositionI[] = [];

  let isGeneratingEnemiesObject: isGeneratingEnemiesObjI = {
    isGeneratingEnemies: true,
  };

  let selectedGamePlayerPosition = {
    playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
    playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
  };

  let enemyCreationDelay = 1000;

  selectedGameMapArr[selectedGamePlayerPosition.playerCurrentX][
    selectedGamePlayerPosition.playerCurrentY
  ] = {
    elementType: "player",
    elementIndex: 0,
  };

  socket.emit("updatePlayerPosition", selectedGamePlayerPosition);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(
      socket,
      selectedGamePlayerPosition,
      selectedGameMapArr
    );
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(
      socket,
      selectedGamePlayerPosition,
      selectedGameMapArr
    );
  });

  socket.on("fireLaser", () => {
    createLaserFunction(
      socket,
      selectedGamePlayerPosition,
      selectedGameLasersArr,
      selectedGameMapArr,
      selectedGameEnemiesArr
    );
  });

  generateRandomEnemy(
    socket,
    selectedGameEnemiesArr,
    enemyCreationDelay,
    isGeneratingEnemiesObject,
    selectedGameMapArr
  );

  socket.on("disconnect", () => {
    console.log("🔥: A user disconnected");
    isGeneratingEnemiesObject.isGeneratingEnemies = false;
  });
});

export { gameSocket };
