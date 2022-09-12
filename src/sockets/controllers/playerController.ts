import { socketIO } from "../socket";
import { laserPositionI, playerPositionI, hasEmitObjectI } from "../types";

const PLAYER_STARTING_POSITION = {
  PLAYER_STARTING_X: 5,
  PLAYER_STARTING_Y: 19,
};

const MAP_DIMENSIONS = {
  MAX_WIDTH: 10,
  MAX_HEIGHT: 20,
};

const playerSocket = socketIO.on("connection", (socket) => {
  console.log(`⚡: ${socket.id} user just connected!`);

  let selectedPlayerPosition = {
    playerCurrentX: PLAYER_STARTING_POSITION.PLAYER_STARTING_X,
    playerCurrentY: PLAYER_STARTING_POSITION.PLAYER_STARTING_Y,
  };

  let selectedPlayerLasersArr: laserPositionI[] = [];

  socket.emit("updatePlayerPosition", selectedPlayerPosition);

  socket.on("movePlayerLeft", () => {
    movePlayerLeftFunction(socket, selectedPlayerPosition);
  });

  socket.on("movePlayerRight", () => {
    movePlayerRightFunction(socket, selectedPlayerPosition);
  });

  socket.on("fireLaser", () => {
    fireLaserFunction(socket, selectedPlayerPosition, selectedPlayerLasersArr);
  });

  socket.on("disconnect", () => {
    console.log("🔥: A user disconnected");
  });
});

const fireLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _selectedPlayerLasersArr: laserPositionI[]
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;
  const createdLaserIndex =
    _selectedPlayerLasersArr.push({
      laserX: playerCurrentX,
      laserY: playerCurrentY - 1,
    }) - 1;

  _socket.emit("createLaser", {
    laserIndex: createdLaserIndex,
    laserPosition: _selectedPlayerLasersArr[createdLaserIndex],
  });
};

const movePlayerLeftFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI
) => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;
  if (playerCurrentX !== 0) {
    _selectedPlayerPosition.playerCurrentX = playerCurrentX - 1;
  }
  _socket.emit("updatePlayerPosition", _selectedPlayerPosition);
};

const movePlayerRightFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI
) => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;
  if (playerCurrentX !== MAP_DIMENSIONS.MAX_WIDTH - 1) {
    _selectedPlayerPosition.playerCurrentX = playerCurrentX + 1;
  }
  _socket.emit("updatePlayerPosition", _selectedPlayerPosition);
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

export { playerSocket };
