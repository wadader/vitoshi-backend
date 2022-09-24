import {
  playerPositionI,
  hasEmitObjectI,
  gameMapType,
  gameElement,
  lasersIndexObjectI,
  scoreObjectI,
} from "../../types";
import { playerLaserDestroysEnemy } from "./interactions";

export const createLaserFunction = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerPosition: playerPositionI,
  _gameMapGrid: gameMapType,
  _lasersIndexObject: lasersIndexObjectI,
  _scoreObject: scoreObjectI
): void => {
  let { playerCurrentX, playerCurrentY } = _selectedPlayerPosition;

  const potentialLaserPosition = {
    x: playerCurrentX,
    y: playerCurrentY - 1,
  };

  //is position in front of laser clear?
  if (
    _gameMapGrid[potentialLaserPosition.x][potentialLaserPosition.y] === null
  ) {
    const createdLaserIndex = _lasersIndexObject.lasersIndex;

    //create, then update index
    _lasersIndexObject.lasersIndex++;

    const createdLaserElement: gameElement = {
      elementType: "laser",
      elementIndex: createdLaserIndex,
      elementPosition: {
        x: potentialLaserPosition.x,
        y: potentialLaserPosition.y,
      },
      isActive: true,
    };

    _gameMapGrid[potentialLaserPosition.x][potentialLaserPosition.y] =
      createdLaserElement;

    _socket.emit("createLaser", {
      laserIndex: createdLaserIndex,
      laserPosition: {
        laserX: potentialLaserPosition.x,
        laserY: potentialLaserPosition.y,
      },
    });

    progressLaserFunc(_socket, _gameMapGrid, createdLaserElement, _scoreObject);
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
  _selectedLaser: gameElement,
  _scoreObject: scoreObjectI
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

              playerLaserDestroysEnemy(
                _socket,
                collidingEnemy,
                _selectedLaser,
                _gameMapGrid,
                _scoreObject
              );

              return;
            }
          }
        }

        progressLaserFunc(_socket, _gameMapGrid, _selectedLaser, _scoreObject);
      }, 100);
    }
  } else {
  }
};
