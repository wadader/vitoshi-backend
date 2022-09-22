import {
  hasEmitObjectI,
  isGeneratingEnemiesObjI,
  enemyI,
  gameMapType,
  laserI,
} from "../../types";
import { playerLaserDestroysEnemy } from "./interactions";

export const generateRandomEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerEnemiesArr: (enemyI | null)[],
  _enemyCreationDelay: number,
  _isGeneratingEnemiesObject: isGeneratingEnemiesObjI,
  _selectedGameMapArr: gameMapType,
  _selectedGameLasersArr: (laserI | null)[]
) => {
  // console.log(
  //   "creating a new enemy after a delay of " + _enemyCreationDelay + " ms"
  // );

  if (_isGeneratingEnemiesObject.isGeneratingEnemies) {
    setTimeout(() => {
      const newEnemyX = Math.floor(Math.random() * 10);

      const potentialEnemy: enemyI = {
        position: {
          x: newEnemyX,
          y: 0,
        },
        isBeingDestroyed: false,
      };

      //if creation position is clear
      if (_selectedGameMapArr[newEnemyX][0] === null) {
        //note in index. Push returns length. Then we subtract 1 to get the latest index
        let createdEnemyIndex =
          _selectedPlayerEnemiesArr.push(potentialEnemy) - 1;

        _selectedGameMapArr[potentialEnemy.position.x][
          potentialEnemy.position.y
        ] = {
          elementIndex: createdEnemyIndex,
          elementType: "enemy",
        };

        const createdEnemyPosition =
          _selectedPlayerEnemiesArr[createdEnemyIndex];

        if (createdEnemyPosition) {
          _socket.emit("createEnemy", {
            enemyIndex: createdEnemyIndex,
            enemyPosition: {
              enemyX: createdEnemyPosition.position.x,
              enemyY: createdEnemyPosition.position.y,
            },
          });

          progressEnemyFunc(
            _socket,
            _selectedPlayerEnemiesArr,
            createdEnemyIndex,
            _selectedGameMapArr,
            _selectedGameLasersArr
          );

          let newEnemyCreationDelay =
            _enemyCreationDelay + 10 ** createdEnemyIndex;
          if (newEnemyCreationDelay < 500) {
            newEnemyCreationDelay = 500;
          }

          generateRandomEnemy(
            _socket,
            _selectedPlayerEnemiesArr,
            newEnemyCreationDelay,
            _isGeneratingEnemiesObject,
            _selectedGameMapArr,
            _selectedGameLasersArr
          );
        } else {
          console.log(
            "something went wrong creating enemy at index:" + createdEnemyIndex
          );
        }
      } else {
        console.log("created enemy will collide");
        generateRandomEnemy(
          _socket,
          _selectedPlayerEnemiesArr,
          _enemyCreationDelay,
          _isGeneratingEnemiesObject,
          _selectedGameMapArr,
          _selectedGameLasersArr
        );
      }
    }, _enemyCreationDelay);
  } else {
    return;
  }
};

export const destroyEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedGameEnemiesArr: (enemyI | null)[],
  _enemyIndex: number,
  _selectedGameMapArr: gameMapType
) => {
  let selectedEnemy = _selectedGameEnemiesArr[_enemyIndex];

  if (selectedEnemy) {
    if (selectedEnemy.isBeingDestroyed === false) {
      selectedEnemy.isBeingDestroyed = true;
      // _selectedGameEnemiesArr[_enemyIndex]=selectedEnemy //this might help

      _selectedGameMapArr[selectedEnemy.position.x][selectedEnemy.position.y] =
        null;

      _selectedGameEnemiesArr[_enemyIndex] = null;

      _socket.emit("destroyEnemy", {
        _enemyIndex,
      });

      console.log("destroyed enemy inside");
    } else {
      console.log(
        "enemy at index:" + _enemyIndex + " is being destroyed already"
      );
    }
  }
};

export const progressEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedGameEnemiesArr: (null | enemyI)[],
  _enemyIndex: number,
  _selectedGameMapArr: gameMapType,
  _selectedPlayerLasersArr: (null | laserI)[]
) => {
  const _selectedEnemy = _selectedGameEnemiesArr[_enemyIndex];

  if (_selectedEnemy) {
    if (_selectedEnemy.isBeingDestroyed === false) {
      if (_selectedEnemy.position.y === 19) {
        //has travelled to playerY
        // setTimeout(() => {
        //   // _socket.emit("updateLaserPosition", {
        //   //   selectedPlayerLaser: {
        //   //     laserX: _selectedPlayerLaser.laserX,
        //   //     laserY: _selectedPlayerLaser.laserY - 1,
        //   //   },
        //   //   laserIndex: _laserIndex,
        //   // });
        //   destroyLaserFunc(
        //     _socket,
        //     _selectedPlayerLasersArr,
        //     _laserIndex,
        //     _selectedGameMapArr
        //   );
        // }, 100);
      } else {
        setTimeout(function () {
          if (
            //Is next block in laser's path clear?
            _selectedGameMapArr[_selectedEnemy.position.x][
              _selectedEnemy.position.y + 1
            ] === null
          ) {
            //  clear current block
            _selectedGameMapArr[_selectedEnemy.position.x][
              _selectedEnemy.position.y
            ] = null;

            //move to next block
            _selectedEnemy.position.y++;

            //update map with new laser position
            _selectedGameMapArr[_selectedEnemy.position.x][
              _selectedEnemy.position.y
            ] = {
              elementType: "enemy",
              elementIndex: _enemyIndex,
            };

            _socket.emit("updateEnemyPosition", {
              selectedEnemyPosition: {
                enemyX: _selectedEnemy.position.x,
                enemyY: _selectedEnemy.position.y,
              },
              enemyIndex: _enemyIndex,
            });
          } else {
            const collidingElementX = _selectedEnemy.position.x;
            const collidingElementY = _selectedEnemy.position.y + 1;

            const collidingElement =
              _selectedGameMapArr[collidingElementX][collidingElementY];

            if (collidingElement) {
              if (collidingElement.elementType === "laser") {
                return;
                //playerlaserdestroysenemy
                // playerLaserDestroysEnemy(
                //   _socket,
                //   _selectedPlayerLasersArr,
                //   collidingElement.elementIndex,
                //   _selectedGameEnemiesArr,
                //   _enemyIndex,
                //   _selectedGameMapArr
                // );
              }
            }

            return;
          }

          progressEnemyFunc(
            _socket,
            _selectedGameEnemiesArr,
            _enemyIndex,
            _selectedGameMapArr,
            _selectedPlayerLasersArr
          );
        }, 400);
      }
    } else {
      console.log(
        "enemy at index:" + _enemyIndex + " is being destroyed and cannot move"
      );
    }
  }
};
