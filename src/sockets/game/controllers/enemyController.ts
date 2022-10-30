import {
  socketBaseI,
  gameElement,
  gameMapType,
  gameObjectI,
} from "../../types";
import { allGamesObject } from "../gameMainLoop";

import { connection } from "../../../database/database";
import { performance } from "perf_hooks";

export const generateRandomEnemy = <SocketType extends socketBaseI>(
  _socket: SocketType,
  _enemyCreationDelay: number,
  currentGame: gameObjectI
) => {
  if (currentGame.isGameActiveObj.isGameActive) {
    let createdEnemyIndex = currentGame.enemiesIndexObject.enemiesIndex++;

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
      if (currentGame.gameMapGrid[newEnemyX][0] === null) {
        //this formula, makes the gap between created enemies shorter on each iteration, but also makes the difference between the old and new gap smaller.
        // so basically, increasing speed of creation, but slower acceleration
        newEnemyCreationDelay =
          _enemyCreationDelay - 1000 * (1 / (createdEnemyIndex + 30));

        // _enemyCreationDelay + 100;
        if (newEnemyCreationDelay < 150) {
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

        currentGame.gameMapGrid[createdEnemyElement.elementPosition.x][
          createdEnemyElement.elementPosition.y
        ] = createdEnemyElement;

        _socket.emit("createEnemy", {
          enemyIndex: createdEnemyIndex,
          enemyPosition: {
            enemyX: createdEnemyElement.elementPosition.x,
            enemyY: createdEnemyElement.elementPosition.y,
          },
        });

        progressEnemyFunc(_socket, createdEnemyElement, currentGame);
      } else {
        console.log("created enemy will collide");
      }
      generateRandomEnemy(_socket, newEnemyCreationDelay, currentGame);
    }, _enemyCreationDelay);
  } else {
    return;
  }
};

export const progressEnemyFunc = <SocketType extends socketBaseI>(
  _socket: SocketType,
  _selectedEnemy: gameElement,
  currentGame: gameObjectI
) => {
  if (currentGame.isGameActiveObj.isGameActive) {
    if (_selectedEnemy.isActive) {
      if (_selectedEnemy.elementPosition.y === 19) {
        endGame(currentGame, _socket);
      } else {
        setTimeout(function () {
          if (
            //Is next block in laser's path clear?
            currentGame.gameMapGrid[_selectedEnemy.elementPosition.x][
              _selectedEnemy.elementPosition.y + 1
            ] === null
          ) {
            //  clear current block
            currentGame.gameMapGrid[_selectedEnemy.elementPosition.x][
              _selectedEnemy.elementPosition.y
            ] = null;

            //update map with new enemy position
            currentGame.gameMapGrid[_selectedEnemy.elementPosition.x][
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
            //next block is not clear
            const collidingElementX = _selectedEnemy.elementPosition.x;
            const collidingElementY = _selectedEnemy.elementPosition.y + 1;

            const collidingElement =
              currentGame.gameMapGrid[collidingElementX][collidingElementY];

            if (collidingElement) {
              if (collidingElement.elementType === "player") {
                endGame(currentGame, _socket);
                return;
              } else return;
            }

            return;
          }

          progressEnemyFunc(_socket, _selectedEnemy, currentGame);
        }, 800);
      }
    } else {
      // enemy moves once after it is destroyed, so this removes it from it's + 1 position
      // a frame/turn based engine might solve ths problem; but for now we do this

      currentGame.gameMapGrid[_selectedEnemy.elementPosition.x][
        _selectedEnemy.elementPosition.y
      ] = null;
      return;
    }
  } else return;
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
  currentGame: gameObjectI,
  _socket?: SocketType
) => {
  console.log(currentGame.scoreObject.score, "score: finishing game");

  let gameRecord;
  if (_socket) {
    const endTime = performance.now();
    const gameTime = endTime - currentGame.startTime;

    //write score to socket here
    gameRecord = {
      userAddress: "Address-1",
      contestant: 23,
      score: currentGame.scoreObject.score,
      time: gameTime,
    };

    _socket.emit("endGame", {
      score: currentGame.scoreObject.score,
      time: gameTime,
    });
    _socket.disconnect();
  } else {
    gameRecord = {
      userAddress: "Address-1",
      contestant: 23,
      score: null,
      time: null,
    };
  }

  currentGame.isGameActiveObj.isGameActive = false;
  delete allGamesObject[currentGame.socketId];

  const query = connection.query(
    "INSERT INTO space_invaders SET ?",
    gameRecord,
    function (error, results, fields) {
      if (error) {
        console.log(error, "error ending Game");
      }
    }
  );
};
