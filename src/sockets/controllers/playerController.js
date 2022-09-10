const { socketIO } = require("../socket");

const PLAYER_STARTING_POSITION = {
  PLAYER_STARTING_X: 5,
  PLAYER_STARTING_Y: 19,
};

const MAP_DIMENSIONS = {
  MAX_WIDTH: 10,
  MAX_HEIGHT: 20,
};

let playerCurrentPosition = {
  playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
  playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
};

socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(socket);
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(socket);
  });

  socket.on("disconnect", () => {
    console.log("🔥: A user disconnected");
  });
});

const movePlayerLeftFunction = (_socket) => {
  let { playerCurrentX, playerCurrentY } = playerCurrentPosition;
  if (playerCurrentX !== 0) {
    playerCurrentPosition.playerCurrentX = playerCurrentX - 1;
  }
  _socket.emit("updatePlayerPosition", playerCurrentPosition);
};

const movePlayerRightFunction = (_socket) => {
  let { playerCurrentX, playerCurrentY } = playerCurrentPosition;
  if (playerCurrentX !== MAP_DIMENSIONS.MAX_WIDTH - 1) {
    playerCurrentPosition.playerCurrentX = playerCurrentX + 1;
  }
  _socket.emit("updatePlayerPosition", playerCurrentPosition);
};