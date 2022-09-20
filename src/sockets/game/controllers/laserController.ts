import { socketIO } from "../../socket";
import {
  laserPositionI,
  playerPositionI,
  hasEmitObjectI,
  enemyPositionI,
  gameElement,
  gameMapType,
} from "../../types";
import { playerLaserDestroysEnemy } from "./interactions";
import { printMap } from "./playerController";

export const createLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _selectedPlayerLasersArr: (laserPositionI | null)[],
  _selectedGameMapArr: gameMapType,
  _selectedGameEnemiesArr: (enemyPositionI | null)[]
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  //note createdLaserIndex. Push returns length. Then we subtract 1 to get the latest index
  const createdLaserIndex =
    _selectedPlayerLasersArr.push({
      laserX: playerCurrentX,
      laserY: playerCurrentY - 1,
    }) - 1;

  const laserPosition = _selectedPlayerLasersArr[createdLaserIndex];

  if (laserPosition) {
    if (
      _selectedGameMapArr[laserPosition.laserX][laserPosition.laserY] === null
    ) {
      _selectedGameMapArr[laserPosition.laserX][laserPosition.laserY] = {
        elementType: "laser",
        elementIndex: createdLaserIndex,
      };

      _socket.emit("createLaser", {
        laserIndex: createdLaserIndex,
        laserPosition: laserPosition,
      });

      progressLaserFunc(
        _socket,
        _selectedPlayerLasersArr,
        createdLaserIndex,
        _selectedGameMapArr,
        _selectedGameEnemiesArr
      );
    } else {
      console.log("created laser will collide");
    }
  }
};

export const destroyLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  selectedPlayerLasersArr: (laserPositionI | null)[],
  laserIndex: number,
  _selectedGameMapArr: gameMapType
) => {
  console.log("Telling client to Destroy Laser at " + laserIndex);

  let selectedPlayerLaser = selectedPlayerLasersArr[laserIndex];
  if (selectedPlayerLaser) {
    _socket.emit("destroyLaser", {
      laserIndex,
    });

    _selectedGameMapArr[selectedPlayerLaser.laserX][
      selectedPlayerLaser.laserY
    ] = null;
  }

  selectedPlayerLaser = null;
};

export const progressLaserFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerLasersArr: (null | laserPositionI)[],
  _laserIndex: number,
  _selectedGameMapArr: gameMapType,
  _selectedGameEnemiesArr: (null | enemyPositionI)[]
) => {
  const _selectedPlayerLaser = _selectedPlayerLasersArr[_laserIndex];

  if (_selectedPlayerLaser) {
    if (_selectedPlayerLaser.laserY === 0) {
      //has travelled past end of map?

      setTimeout(() => {
        _socket.emit("updateLaserPosition", {
          selectedPlayerLaser: {
            laserX: _selectedPlayerLaser.laserX,
            laserY: _selectedPlayerLaser.laserY - 1,
          },
          laserIndex: _laserIndex,
        });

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
          _selectedGameMapArr[_selectedPlayerLaser.laserX][
            _selectedPlayerLaser.laserY - 1
          ] === null
        ) {
          //  clear current block
          _selectedGameMapArr[_selectedPlayerLaser.laserX][
            _selectedPlayerLaser.laserY
          ] = null;

          //move to next block
          _selectedPlayerLaser.laserY--;

          _socket.emit("updateLaserPosition", {
            selectedPlayerLaser: _selectedPlayerLaser,
            laserIndex: _laserIndex,
          });

          //update map with new laser position
          _selectedGameMapArr[_selectedPlayerLaser.laserX][
            _selectedPlayerLaser.laserY
          ] = {
            elementType: "laser",
            elementIndex: _laserIndex,
          };
        } else {
          const collidingElementX = _selectedPlayerLaser.laserX;
          const collidingElementY = _selectedPlayerLaser.laserY - 1;

          const collidingElement =
            _selectedGameMapArr[collidingElementX][collidingElementY];

          if (collidingElement) {
            if (collidingElement.elementType === "enemy") {
              //playerlaserdestroysenemy
              playerLaserDestroysEnemy(
                _socket,
                _selectedPlayerLasersArr,
                _laserIndex,
                _selectedGameEnemiesArr,
                collidingElement.elementIndex,
                _selectedGameMapArr
              );
            }
          }

          return;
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
  }
};
