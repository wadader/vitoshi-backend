import { socketIO } from "../../socket";
import {
  laserI,
  playerPositionI,
  hasEmitObjectI,
  enemyI,
  gameElement,
  gameMapType,
} from "../../types";
import {
  playerLaserDestroysEnemy,
  playerLaserDestroysEnemyNew,
} from "./interactions";

export const createLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _selectedPlayerLasersArr: (laserI | null)[],
  _selectedGameMapArr: gameMapType,
  _selectedGameEnemiesArr: (enemyI | null)[]
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  const potentialLaser: laserI = {
    position: { x: playerCurrentX, y: playerCurrentY - 1 },
    isBeingDestroyed: false,
  };

  //is position in front of laser clear?
  if (
    _selectedGameMapArr[potentialLaser.position.x][
      potentialLaser.position.y
    ] === null
  ) {
    //note createdLaserIndex. Push returns length. Then we subtract 1 to get the latest index
    const createdLaserIndex = _selectedPlayerLasersArr.push(potentialLaser) - 1;

    const createdLaser = _selectedPlayerLasersArr[createdLaserIndex];

    if (createdLaser) {
      _selectedGameMapArr[createdLaser.position.x][createdLaser.position.y] = {
        elementType: "laser",
        elementIndex: createdLaserIndex,
      };

      _socket.emit("createLaser", {
        laserIndex: createdLaserIndex,
        laserPosition: {
          laserX: createdLaser.position.x,
          laserY: createdLaser.position.y,
        },
      });

      progressLaserFunc(
        _socket,
        _selectedPlayerLasersArr,
        createdLaserIndex,
        _selectedGameMapArr,
        _selectedGameEnemiesArr
      );
    }
  } else {
    console.log("created laser will collide");
  }
};

export const destroyLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  selectedPlayerLasersArr: (laserI | null)[],
  laserIndex: number,
  _selectedGameMapArr: gameMapType
) => {
  let selectedPlayerLaser = selectedPlayerLasersArr[laserIndex];
  if (selectedPlayerLaser) {
    if (selectedPlayerLaser.isBeingDestroyed === false) {
      selectedPlayerLaser.isBeingDestroyed = true;
      // _selectedGameEnemiesArr[_enemyIndex]=selectedEnemy //this might help if adjusted for lasers

      _selectedGameMapArr[selectedPlayerLaser.position.x][
        selectedPlayerLaser.position.y
      ] = null;

      selectedPlayerLasersArr[laserIndex] = null;

      _socket.emit("destroyLaser", {
        laserIndex,
      });

      console.log("destroyed laser inside");
    }
  } else {
    console.log("laser at index:" + laserIndex + " is being destroyed already");
  }
};

export const progressLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerLasersArr: (null | laserI)[],
  _laserIndex: number,
  _selectedGameMapArr: gameMapType,
  _selectedGameEnemiesArr: (null | enemyI)[]
) => {
  const _selectedPlayerLaser = _selectedPlayerLasersArr[_laserIndex];

  if (_selectedPlayerLaser) {
    if (_selectedPlayerLaser.isBeingDestroyed === false) {
      if (_selectedPlayerLaser.position.y === 0) {
        //has travelled past end of map?

        setTimeout(() => {
          destroyLaserFunc(
            _socket,
            _selectedPlayerLasersArr,
            _laserIndex,
            _selectedGameMapArr
          );
        }, 100);
      } else {
        setTimeout(function () {
          if (
            //Is next block in laser's path clear?
            _selectedGameMapArr[_selectedPlayerLaser.position.x][
              _selectedPlayerLaser.position.y - 1
            ] === null
          ) {
            //  clear current block
            _selectedGameMapArr[_selectedPlayerLaser.position.x][
              _selectedPlayerLaser.position.y
            ] = null;

            //move to next block
            _selectedPlayerLaser.position.y--;

            _socket.emit("updateLaserPosition", {
              selectedLaserPosition: {
                laserX: _selectedPlayerLaser.position.x,
                laserY: _selectedPlayerLaser.position.y,
              },
              laserIndex: _laserIndex,
            });

            //update map with new laser position
            _selectedGameMapArr[_selectedPlayerLaser.position.x][
              _selectedPlayerLaser.position.y
            ] = {
              elementType: "laser",
              elementIndex: _laserIndex,
            };
          } else {
            const collidingX = _selectedPlayerLaser.position.x;
            const collidingY = _selectedPlayerLaser.position.y - 1;

            const collidingElement =
              _selectedGameMapArr[collidingX][collidingY];

            if (collidingElement) {
              if (collidingElement.elementType === "enemy") {
                // you should be able to null the 2d array value in the function but can't
                // changing it outside, this is fixing it right now but really should be in the function
                // _selectedGameMapArr[collidingX][collidingY] = null;

                //playerlaserdestroysenemy
                playerLaserDestroysEnemyNew(
                  _socket,
                  _selectedPlayerLasersArr,
                  _laserIndex,
                  _selectedGameEnemiesArr,
                  collidingElement.elementIndex,
                  _selectedGameMapArr,
                  {
                    collidingX,
                    collidingY,
                  }
                );

                return;

                // printMap(_selectedGameMapArr);
              }
            }
          }

          progressLaserFunc(
            _socket,
            _selectedPlayerLasersArr,
            _laserIndex,
            _selectedGameMapArr,
            _selectedGameEnemiesArr
          );
        }, 100);
      }
    } else {
      console.log(
        "laser at index:" + _laserIndex + " is being destroyed and cannot move"
      );
    }
  }
};
