import { socketIO } from "../socket";
import { createLaserFunction } from "./controllers/laserController";
import {
  movePlayerLeftFunction,
  movePlayerRightFunction,
} from "./controllers/playerController";
import { generateRandomEnemy } from "./controllers/enemyController";
import { PLAYER_STARTING_POSITION, MAP_DIMENSIONS } from "./GAME_CONSTANTS";

import {
  allGamesObjectI,
  enemiesIndexObjectI,
  gameMapType,
  isGeneratingEnemiesObjI,
  lasersIndexObjectI,
  scoreObjectI,
} from "../types";

const allGamesObject: allGamesObjectI = {};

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
    isGeneratingEnemiesObject: {
      isGeneratingEnemies: true,
    },
    gamePlayerPosition: {
      playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
      playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
    },
  };

  const gameMapGrid: gameMapType = allGamesObject[socket.id].gameMapGrid;

  let lasersIndexObject: lasersIndexObjectI = allGamesObject[socket.id].lasersIndexObject;

  let enemiesIndexObject: enemiesIndexObjectI = allGamesObject[socket.id].enemiesIndexObject;

  let scoreObject: scoreObjectI = allGamesObject[socket.id].scoreObject

  let isGeneratingEnemiesObject: isGeneratingEnemiesObjI = allGamesObject[socket.id].isGeneratingEnemiesObject

  // let gamePlayerPosition = ;

  let enemyCreationDelay = 2000;

  gameMapGrip[gamePlayerPosition.playerCurrentX][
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
