import {
  socketBaseI,
  isGeneratingEnemiesObjI,
  gameElement,
  gameMapType,
  enemiesIndexObjectI,
  scoreObjectI,
} from "../../types";

import { connection } from "../../../database/database";

export const generateRandomEnemy = <SocketType extends socketBaseI>(
  _socket: SocketType,
  _enemyCreationDelay: number,
  _enemiesIndexObject: enemiesIndexObjectI,
  _isGeneratingEnemiesObject: isGeneratingEnemiesObjI,
  _gameMapGrid: gameMapType,
  _score: scoreObjectI
) => {
  if (_isGeneratingEnemiesObject.isGeneratingEnemies) {
    let createdEnemyIndex = _enemiesIndexObject.enemiesIndex++;

    setTimeout(() => {
      const newEnemyX = Math.floor(Math.random() * 10);

      const potentialEnemy = {
        position: {
          x: newEnemyX,
          y: 0,
        },
        isBeingDestroyed: false,
      };

      let newEnemyCreationDelay = _enemyCreationDelay;

      //if creation position is clear
      if (_gameMapGrid[newEnemyX][0] === null) {
        //this formula, makes the gap between created enemies shorter on each iteration, but also makes the difference between the old and new gap smaller.
        // so basically, increasing speed of creation, but slower acceleration
        newEnemyCreationDelay =
          _enemyCreationDelay - 1000 * (1 / (createdEnemyIndex + 15));

        // console.log(newEnemyCreationDelay, "newEnemyCreationDelay");

        // _enemyCreationDelay + 100;
        if (newEnemyCreationDelay < 250) {
          newEnemyCreationDelay = 250;
        }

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

        _socket.emit("createEnemy", {
          enemyIndex: createdEnemyIndex,
          enemyPosition: {
            enemyX: createdEnemyElement.elementPosition.x,
            enemyY: createdEnemyElement.elementPosition.y,
          },
        });

        progressEnemyFunc(_socket, _gameMapGrid, createdEnemyElement, _score);
      } else {
        console.log("created enemy will collide");
      }
      generateRandomEnemy(
        _socket,
        newEnemyCreationDelay,
        _enemiesIndexObject,
        _isGeneratingEnemiesObject,
        _gameMapGrid,
        _score
      );
    }, _enemyCreationDelay);
  } else {
    return;
  }
};

export const progressEnemyFunc = <SocketType extends socketBaseI>(
  _socket: SocketType,
  _gameMapGrid: gameMapType,
  _selectedEnemy: gameElement,
  _score: scoreObjectI
) => {
  if (_selectedEnemy.isActive) {
    if (_selectedEnemy.elementPosition.y === 19) {
      endGame(_socket, _score);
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

          //update map with new enemy position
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

        progressEnemyFunc(_socket, _gameMapGrid, _selectedEnemy, _score);
      }, 800);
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

export const destroyEnemyFunc = <SocketType extends socketBaseI>(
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

export const endGame = <SocketType extends socketBaseI>(
  _socket: SocketType,
  _scoreObject: scoreObjectI
) => {
  console.log(_scoreObject.score, "score: finishing game");

  //write score to socket here
  const gameRecord = {
    userAddress: 1,
    contestant: "contestant-1",
    score: _scoreObject.score,
  };
  const query = connection.query(
    "INSERT INTO space_invaders SET ?",
    gameRecord,
    function (error, results, fields) {
      if (error) {
        console.log("error ending Game");
      }
      // Neat!
    }
  );
  console.log(query.sql);

  _socket.disconnect();
};
