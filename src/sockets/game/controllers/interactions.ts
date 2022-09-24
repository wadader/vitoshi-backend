import {
  gameElement,
  gameMapType,
  hasEmitObjectI,
  scoreObjectI,
} from "../../types";
import { destroyEnemyFunc } from "./enemyController";
import { destroyLaserFunc } from "./laserController";

export const playerLaserDestroysEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  collidingEnemy: gameElement,
  collidingLaser: gameElement,
  _gameMapGrid: gameMapType,
  _scoreObject: scoreObjectI
) => {
  try {
    destroyEnemyFunc(_socket, collidingEnemy, _gameMapGrid);
    destroyLaserFunc(_socket, collidingLaser, _gameMapGrid);

    _scoreObject.score++;

    _socket.emit("updateScore", _scoreObject.score);

    console.log(_scoreObject, "scoreObj");
  } catch (e) {
    console.log(e, "error in playerLaserDestroys enemy");
  }
  return;
};
