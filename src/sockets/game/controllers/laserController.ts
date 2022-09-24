import {
  laserI,
  playerPositionI,
  hasEmitObjectI,
  enemyI,
  gameMapType,
  gameElement,
} from "../../types";
import { playerLaserDestroysEnemy } from "./interactions";

export const createLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _selectedPlayerLasersArr: (laserI | null)[],
  _gameMapGrid: gameMapType,
  _selectedGameEnemiesArr: (enemyI | null)[]
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  const potentialLaser: laserI = {
    position: { x: playerCurrentX, y: playerCurrentY - 1 },
    isBeingDestroyed: false,
  };

  //is position in front of laser clear?
  if (
    _gameMapGrid[potentialLaser.position.x][potentialLaser.position.y] === null
  ) {
    //note createdLaserIndex. Push returns length. Then we subtract 1 to get the latest index
    const createdLaserIndex = _selectedPlayerLasersArr.push(potentialLaser) - 1;

    const createdLaserArrItem = _selectedPlayerLasersArr[createdLaserIndex];

    if (createdLaserArrItem) {
      const createdLaserElement: gameElement = {
        elementType: "laser",
        elementIndex: createdLaserIndex,
        elementPosition: {
          x: createdLaserArrItem.position.x,
          y: createdLaserArrItem.position.y,
        },
        isActive: true,
      };

      _gameMapGrid[createdLaserArrItem.position.x][
        createdLaserArrItem.position.y
      ] = createdLaserElement;

      _socket.emit("createLaser", {
        laserIndex: createdLaserIndex,
        laserPosition: {
          laserX: createdLaserArrItem.position.x,
          laserY: createdLaserArrItem.position.y,
        },
      });

      progressLaserFunc(_socket, _gameMapGrid, createdLaserElement);
    }
  } else {
    console.log("created laser will collide");
  }
};

export const destroyLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  laserGameElement: gameElement,
  _gameMapGrid: gameMapType
) => {
  laserGameElement.isActive = false;

  _gameMapGrid[laserGameElement.elementPosition.x][
    laserGameElement.elementPosition.y
  ] = null;

  _socket.emit("destroyLaser", {
    laserIndex: laserGameElement.elementIndex,
  });
};

export const progressLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _gameMapGrid: gameMapType,
  _selectedLaser: gameElement
) => {
  if (_selectedLaser.isActive) {
    if (_selectedLaser.elementPosition.y === 0) {
      //has travelled past end of map?

      setTimeout(() => {
        destroyLaserFunc(_socket, _selectedLaser, _gameMapGrid);
      }, 100);
    } else {
      setTimeout(function () {
        if (
          //Is next block in laser's path clear?
          _gameMapGrid[_selectedLaser.elementPosition.x][
            _selectedLaser.elementPosition.y - 1
          ] === null
        ) {
          //  clear current block
          _gameMapGrid[_selectedLaser.elementPosition.x][
            _selectedLaser.elementPosition.y
          ] = null;

          //move to next block
          _selectedLaser.elementPosition.y--;

          _socket.emit("updateLaserPosition", {
            selectedLaserPosition: {
              laserX: _selectedLaser.elementPosition.x,
              laserY: _selectedLaser.elementPosition.y,
            },
            laserIndex: _selectedLaser.elementIndex,
          });

          //update map with new laser position
          _gameMapGrid[_selectedLaser.elementPosition.x][
            _selectedLaser.elementPosition.y
          ] = {
            elementType: "laser",
            elementIndex: _selectedLaser.elementIndex,
            elementPosition: {
              x: _selectedLaser.elementPosition.x,
              y: _selectedLaser.elementPosition.y,
            },
            isActive: true,
          };
        } else {
          const collidingX = _selectedLaser.elementPosition.x;
          const collidingY = _selectedLaser.elementPosition.y - 1;

          const collidingElement = _gameMapGrid[collidingX][collidingY];

          if (collidingElement) {
            if (collidingElement.elementType === "enemy") {
              const collidingEnemy = collidingElement;
              //playerlaserdestroysenemy
              playerLaserDestroysEnemy(
                _socket,
                collidingEnemy,
                _selectedLaser,
                _gameMapGrid
              );

              return;
              // printMap(_selectedGameMapArr);
            }
          }
        }

        progressLaserFunc(_socket, _gameMapGrid, _selectedLaser);
      }, 100);
    }
  } else {
  }
};
