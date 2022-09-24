import { socketIO } from "../../socket";
import {
  laserI,
  playerPositionI,
  hasEmitObjectI,
  enemyI,
  gameMapObject,
  gameElement,
} from "../../types";
import { playerLaserDestroysEnemyNew } from "./interactions";

export const createLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _selectedPlayerLasersArr: (laserI | null)[],
  _selectedGameMapObject: gameMapObject,
  _selectedGameEnemiesArr: (enemyI | null)[]
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  const potentialLaser: laserI = {
    position: { x: playerCurrentX, y: playerCurrentY - 1 },
    isBeingDestroyed: false,
  };

  //is position in front of laser clear?
  if (
    _selectedGameMapObject.gameMapArr[potentialLaser.position.x][
      potentialLaser.position.y
    ] === null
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

      _selectedGameMapObject.gameMapArr[createdLaserArrItem.position.x][
        createdLaserArrItem.position.y
      ] = createdLaserElement;

      _socket.emit("createLaser", {
        laserIndex: createdLaserIndex,
        laserPosition: {
          laserX: createdLaserArrItem.position.x,
          laserY: createdLaserArrItem.position.y,
        },
      });

      progressLaserFunc(_socket, _selectedGameMapObject, createdLaserElement);
    }
  } else {
    console.log("created laser will collide");
  }
};

export const destroyLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  laserGameElement: gameElement,
  _selectedGameMapObject: gameMapObject
) => {
  _selectedGameMapObject.gameMapArr[laserGameElement.elementPosition.x][
    laserGameElement.elementPosition.y
  ] = null;

  _socket.emit("destroyLaser", {
    laserIndex: laserGameElement.elementIndex,
  });

  console.log("destroyed laser inside");
};

export const progressLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _gameMapObject: gameMapObject,
  _selectedLaser: gameElement
) => {
  if (_selectedLaser.isActive) {
    if (_selectedLaser.elementPosition.y === 0) {
      //has travelled past end of map?

      setTimeout(() => {
        destroyLaserFunc(_socket, _selectedLaser, _gameMapObject);
      }, 100);
    } else {
      setTimeout(function () {
        if (
          //Is next block in laser's path clear?
          _gameMapObject.gameMapArr[_selectedLaser.elementPosition.x][
            _selectedLaser.elementPosition.y - 1
          ] === null
        ) {
          //  clear current block
          _gameMapObject.gameMapArr[_selectedLaser.elementPosition.x][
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
          _gameMapObject.gameMapArr[_selectedLaser.elementPosition.x][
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

          const collidingElement =
            _gameMapObject.gameMapArr[collidingX][collidingY];

          console.log(collidingX, "collidingX");
          console.log(collidingY, "collidingY");
          console.log(collidingElement, "collidingElement");

          if (collidingElement) {
            if (collidingElement.elementType === "enemy") {
              const collidingEnemy = collidingElement;
              //playerlaserdestroysenemy
              playerLaserDestroysEnemyNew(
                _socket,
                collidingEnemy,
                _selectedLaser,
                _gameMapObject
              );

              return;
              // printMap(_selectedGameMapArr);
            }
          }
        }

        progressLaserFunc(_socket, _gameMapObject, _selectedLaser);
      }, 100);
    }
  } else {
    console.log(
      "laser at index:" +
        _selectedLaser.elementIndex +
        " is being destroyed and cannot move"
    );
  }
};
