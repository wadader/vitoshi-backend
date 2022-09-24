import {
  hasEmitObjectI,
  isGeneratingEnemiesObjI,
  enemyI,
  gameElement,
  gameMapType,
} from "../../types";

export const generateRandomEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedPlayerEnemiesArr: (enemyI | null)[],
  _enemyCreationDelay: number,
  _isGeneratingEnemiesObject: isGeneratingEnemiesObjI,
  _gameMapGrid: gameMapType
) => {
  console.log(
    "creating a new enemy after a delay of " + _enemyCreationDelay + " ms"
  );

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
      if (_gameMapGrid[newEnemyX][0] === null) {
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

        _gameMapGrid[createdEnemyElement.elementPosition.x][
          createdEnemyElement.elementPosition.y
        ] = createdEnemyElement;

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

          progressEnemyFunc(_socket, _gameMapGrid, createdEnemyElement);

          let newEnemyCreationDelay =
            // _enemyCreationDelay - 1.1 ** createdEnemyIndex;
            _enemyCreationDelay - 100;
          if (newEnemyCreationDelay < 250) {
            newEnemyCreationDelay = 250;
          }

          generateRandomEnemy(
            _socket,
            _selectedPlayerEnemiesArr,
            newEnemyCreationDelay,
            _isGeneratingEnemiesObject,
            _gameMapGrid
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
          _gameMapGrid
        );
      }
    }, _enemyCreationDelay);
  } else {
    return;
  }
};

export const progressEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _gameMapGrid: gameMapType,
  _selectedEnemy: gameElement
) => {
  if (_selectedEnemy.isActive) {
    if (_selectedEnemy.elementPosition.y === 19) {
      destroyEnemyFunc(_socket, _selectedEnemy, _gameMapGrid);
    } else {
      setTimeout(function () {
        if (
          //Is next block in laser's path clear?
          _gameMapGrid[_selectedEnemy.elementPosition.x][
            _selectedEnemy.elementPosition.y + 1
          ] === null
        ) {
          //  clear current block
          _gameMapGrid[_selectedEnemy.elementPosition.x][
            _selectedEnemy.elementPosition.y
          ] = null;

          //move to next block

          //update map with new laser position
          _gameMapGrid[_selectedEnemy.elementPosition.x][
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
            _gameMapGrid[collidingElementX][collidingElementY];

          if (collidingElement) {
            return;
          }

          return;
        }

        progressEnemyFunc(_socket, _gameMapGrid, _selectedEnemy);
      }, 400);
    }
  } else {
    // enemy moves once after it is destroyed, so this removes it from it's + 1 position
    // a frame/turn based engine might solve ths problem; but for now we do this

    _gameMapGrid[_selectedEnemy.elementPosition.x][
      _selectedEnemy.elementPosition.y
    ] = null;
    return;
  }
};

export const destroyEnemyFunc = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedEnemy: gameElement,
  _gameMapGrid: gameMapType
) => {
  // as enemy usually moves once after being destroyed in a conclusion, the expression to remove it from the map is repeated in progressEnemyFunc, controlled via the .isActive flag
  // however, we remove it here as well, in case it hasn't moved
  // this isn't an ideal solution, a proper solution might be a frame/turn based engine, which would be a huge project in itself

  _selectedEnemy.isActive = false;

  _socket.emit("destroyEnemy", {
    enemyIndex: _selectedEnemy.elementIndex,
  });

  _gameMapGrid[_selectedEnemy.elementPosition.x][
    _selectedEnemy.elementPosition.y
  ] = null;
};
