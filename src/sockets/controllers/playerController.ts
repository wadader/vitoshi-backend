import { socketIO } from "../socket";
import {
  laserPositionI,
  playerPositionI,
  hasEmitObjectI,
  enemyPositionI,
} from "../types";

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

  let selectedPlayerEnemiesArr: enemyPositionI[] = [];

  let continueGeneratingEnemies: boolean = true;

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

  let enemyCreationDelay = 2000;

  const generateRandomEnemy = <SocketType extends hasEmitObjectI>(
    _socket: SocketType,
    selectedPlayerEnemiesArr: (enemyPositionI | null)[],
    _enemyCreationDelay: number
  ) => {
    console.log(
      "creating a new enemy after a delay of " + _enemyCreationDelay + " ms"
    );
    if (continueGeneratingEnemies) {
      setTimeout(() => {
        //note in index. Push returns length. Then we subtract 1 to get the latest index
        let createdEnemyIndex =
          selectedPlayerEnemiesArr.push({
            enemyY: 0,
            enemyX: Math.floor(Math.random() * 10),
          }) - 1;

        socket.emit("createEnemy", {
          enemyIndex: createdEnemyIndex,
          enemyPosition: selectedPlayerEnemiesArr[createdEnemyIndex],
        });

        let newEnemyCreationDelay = _enemyCreationDelay;
        if (newEnemyCreationDelay < 1000) {
        } else {
          newEnemyCreationDelay =
            newEnemyCreationDelay - (createdEnemyIndex + 1) * 10;
        }

        generateRandomEnemy(
          _socket,
          selectedPlayerEnemiesArr,
          newEnemyCreationDelay
        );
      }, _enemyCreationDelay);
    } else {
    }
  };

  generateRandomEnemy(socket, selectedPlayerEnemiesArr, enemyCreationDelay);

  socket.on("disconnect", () => {
    console.log("🔥: A user disconnected");
    continueGeneratingEnemies = false;
  });
});

const fireLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _selectedPlayerLasersArr: laserPositionI[]
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  //note in index. Push returns length. Then we subtract 1 to get the latest index
  const createdLaserIndex =
    _selectedPlayerLasersArr.push({
      laserX: playerCurrentX,
      laserY: playerCurrentY - 1,
    }) - 1;

  _socket.emit("createLaser", {
    laserIndex: createdLaserIndex,
    laserPosition: _selectedPlayerLasersArr[createdLaserIndex],
  });

  progressLaserFunc(_socket, _selectedPlayerLasersArr, createdLaserIndex);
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

const progressLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  selectedPlayerLasersArr: (null | laserPositionI)[],
  laserIndex: number
) => {
  const selectedPlayerLaser = selectedPlayerLasersArr[laserIndex];

  if (selectedPlayerLaser && selectedPlayerLaser.laserY < 0) {
    console.log("laser reached end");
    destroyLaserFunc(_socket, selectedPlayerLasersArr, laserIndex);
  } else {
    setTimeout(function () {
      if (selectedPlayerLaser) {
        selectedPlayerLaser.laserY--;
        _socket.emit("updateLaserPosition", {
          selectedPlayerLaser,
          laserIndex,
        });
        progressLaserFunc(_socket, selectedPlayerLasersArr, laserIndex);
      }
    }, 100);
  }
};

const destroyLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  selectedPlayerLasersArr: (laserPositionI | null)[],
  laserIndex: number
) => {
  console.log("Telling client to Destroy Laser at " + laserIndex);

  let selectedPlayerLaser = selectedPlayerLasersArr[laserIndex];
  _socket.emit("destroyLaser", {
    laserIndex,
  });
  selectedPlayerLaser = null;
};

export { playerSocket };
