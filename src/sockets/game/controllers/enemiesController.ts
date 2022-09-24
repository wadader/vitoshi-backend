import {
  hasEmitObjectI,
  isGeneratingEnemiesObjI,
  enemyI,
  gameMapObject,
  gameElement,
} from "../../types";

export const generateRandomEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerEnemiesArr: (enemyI | null)[],
  _enemyCreationDelay: number,
  _isGeneratingEnemiesObject: isGeneratingEnemiesObjI,
  _selectedGameMapObject: gameMapObject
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
      if (_selectedGameMapObject.gameMapArr[newEnemyX][0] === null) {
        //note in index. Push returns length. Then we subtract 1 to get the latest index
        let createdEnemyIndex =
          _selectedPlayerEnemiesArr.push(potentialEnemy) - 1;

        const createdEnemyElement: gameElement = {
          elementIndex: createdEnemyIndex,
          elementType: "enemy",
          elementPosition: {
            x: potentialEnemy.position.x,
            y: potentialEnemy.position.y,
          },
          isActive: true,
        };

        _selectedGameMapObject.gameMapArr[
          createdEnemyElement.elementPosition.x
        ][createdEnemyElement.elementPosition.y] = createdEnemyElement;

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
            _selectedGameMapObject,
            createdEnemyElement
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
            _selectedGameMapObject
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
          _selectedGameMapObject
        );
      }
    }, _enemyCreationDelay);
  } else {
    return;
  }
};

// export const destroyEnemyFunc = <SocketType extends hasEmitObjectI>(
//   _socket: SocketType,
//   _selectedGameEnemiesArr: (enemyI | null)[],
//   _enemyIndex: number,
//   _selectedGameMapObject: gameMapObject
// ) => {
//   let selectedEnemy = _selectedGameEnemiesArr[_enemyIndex];

//   if (selectedEnemy) {
//     if (selectedEnemy.isBeingDestroyed === false) {
//       selectedEnemy.isBeingDestroyed = true;

//       _selectedGameMapObject.gameMapArr[selectedEnemy.position.x][
//         selectedEnemy.position.y
//       ] = null;

//       _selectedGameEnemiesArr[_enemyIndex] = null;

//       _socket.emit("destroyEnemy", {
//         _enemyIndex,
//       });

//       console.log("destroyed enemy inside");
//     } else {
//       console.log(
//         "enemy at index:" + _enemyIndex + " is being destroyed already"
//       );
//     }
//   }
// };

export const progressEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedGameMapObject: gameMapObject,
  _selectedEnemy: gameElement
) => {
  if (_selectedEnemy.isActive) {
    if (_selectedEnemy.elementPosition.y === 19) {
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
          _selectedGameMapObject.gameMapArr[_selectedEnemy.elementPosition.x][
            _selectedEnemy.elementPosition.y + 1
          ] === null
        ) {
          //  clear current block
          _selectedGameMapObject.gameMapArr[_selectedEnemy.elementPosition.x][
            _selectedEnemy.elementPosition.y
          ] = null;

          //move to next block

          //update map with new laser position
          _selectedGameMapObject.gameMapArr[_selectedEnemy.elementPosition.x][
            _selectedEnemy.elementPosition.y + 1
          ] = _selectedEnemy;

          _selectedEnemy.elementPosition.y++;

          _socket.emit("updateEnemyPosition", {
            selectedEnemyPosition: {
              enemyX: _selectedEnemy.elementPosition.x,
              enemyY: _selectedEnemy.elementPosition.y,
            },
            enemyIndex: _selectedEnemy.elementIndex,
          });
        } else {
          const collidingElementX = _selectedEnemy.elementPosition.x;
          const collidingElementY = _selectedEnemy.elementPosition.y + 1;

          const collidingElement =
            _selectedGameMapObject.gameMapArr[collidingElementX][
              collidingElementY
            ];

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

        progressEnemyFunc(_socket, _selectedGameMapObject, _selectedEnemy);
      }, 400);
    }
  } else {

    //// as there is no frames engine/system
    _selectedGameMapObject.gameMapArr[_selectedEnemy.elementPosition.x][
      _selectedEnemy.elementPosition.y
    ] = null;
    return;
  }
};
