import { socketIO } from "../socket";
import { laserPositionI } from "../types";

const PLAYER_STARTING_POSITION = {
  PLAYER_STARTING_X: 5,
  PLAYER_STARTING_Y: 19,
};

const MAP_DIMENSIONS = {
  MAX_WIDTH: 10,
  MAX_HEIGHT: 20,
};

let playerPositionsMap = new Map();

let playerLaserArrMap = new Map();

const playerSocket = socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  let selectedPlayerStartingPosition = {
    playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
    playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
  };

  let SelectedPlayerLasersArr: laserPositionI[] = [];

  playerPositionsMap.set(socket.id, selectedPlayerStartingPosition);
  playerLaserArrMap.set(socket.id, SelectedPlayerLasersArr);

  socket.emit("updatePlayerPosition", selectedPlayerStartingPosition);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(socket);
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(socket);
  });

  socket.on("fireLaser", () => {
    fireLaserFunction(socket);
  });

  const movePlayerLeftFunction = (_socket: typeof socket) => {
    let selectedPlayerPosition = playerPositionsMap.get(_socket.id);
    let { playerCurrentX, playerCurrentY } = selectedPlayerPosition;
    if (playerCurrentX !== 0) {
      selectedPlayerPosition.playerCurrentX = playerCurrentX - 1;
    }
    _socket.emit("updatePlayerPosition", selectedPlayerPosition);
  };

  const movePlayerRightFunction = (_socket: typeof socket) => {
    let selectedPlayerPosition = playerPositionsMap.get(_socket.id);
    let { playerCurrentX, playerCurrentY } = selectedPlayerPosition;
    if (playerCurrentX !== MAP_DIMENSIONS.MAX_WIDTH - 1) {
      selectedPlayerPosition.playerCurrentX = playerCurrentX + 1;
    }
    _socket.emit("updatePlayerPosition", selectedPlayerPosition);
  };

  const fireLaserFunction = (_socket: typeof socket) => {
    console.log("firing laser");

    let selectedPlayerPosition = playerPositionsMap.get(_socket.id);
    let { playerCurrentX, playerCurrentY } = selectedPlayerPosition;
    const createdLaserIndex =
      SelectedPlayerLasersArr.push({
        laserX: playerCurrentX,
        laserY: playerCurrentY - 1,
      }) - 1;

    console.log(createdLaserIndex, "createdLaserIndex");

    _socket.emit("createLaser", {
      laserIndex: createdLaserIndex,
      laserPosition: SelectedPlayerLasersArr[createdLaserIndex],
    });
  };

  // const travelLaserFunc = (_socket: typeof socket, _laser:any) => {

  //     SelectedPlayerLasersArr.push({
  //       laserX: playerCurrentX,
  //       laserY: playerCurrentY - 1,
  //     }) - 1;

  //   console.log(createdLaserIndex, "createdLaserIndex");

  //   _socket.emit("createLaser", {
  //     laserIndex: createdLaserIndex,
  //     laserPosition: SelectedPlayerLasersArr[createdLaserIndex],
  //   });
  // };

  socket.on("disconnect", () => {
    playerPositionsMap.delete(socket.id);
    console.log("🔥: A user disconnected");
  });
});

export { playerSocket };
