import { Request, Response } from "express";

import { socketIO } from "../socket";

const PLAYER_STARTING_POSITION = {
  PLAYER_STARTING_X: 5,
  PLAYER_STARTING_Y: 19,
};
  
const MAP_DIMENSIONS = {
  MAX_WIDTH: 10,
  MAX_HEIGHT: 20,
};

let playerCurrentPositionObject = {
  playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
  playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
};

let playerPositionsMap = new Map();``

socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  let selectedPlayerStartingPosition = structuredClone(
    playerCurrentPositionObject
  );

  playerPositionsMap.set(socket.id, selectedPlayerStartingPosition);

  socket.emit("updatePlayerPosition", selectedPlayerStartingPosition);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(socket);
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(socket);
  });

  socket.on("disconnect", () => {
    playerPositionsMap.delete(socket.id);
    console.log("🔥: A user disconnected");
  });
});

const movePlayerLeftFunction = (_socket: any) => {
  let selectedPlayerPosition = playerPositionsMap.get(_socket.id);
  let { playerCurrentX, playerCurrentY } = selectedPlayerPosition;
  if (playerCurrentX !== 0) {
    selectedPlayerPosition.playerCurrentX = playerCurrentX - 1;
  }
  _socket.emit("updatePlayerPosition", selectedPlayerPosition);
};

const movePlayerRightFunction = (_socket: any) => {
  let selectedPlayerPosition = playerPositionsMap.get(_socket.id);
  let { playerCurrentX, playerCurrentY } = selectedPlayerPosition;
  if (playerCurrentX !== MAP_DIMENSIONS.MAX_WIDTH - 1) {
    selectedPlayerPosition.playerCurrentX = playerCurrentX + 1;
  }
  _socket.emit("updatePlayerPosition", selectedPlayerPosition);
};
