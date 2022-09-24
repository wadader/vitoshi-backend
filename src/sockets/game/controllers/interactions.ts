import { gameElement, gameMapType, hasEmitObjectI } from "../../types";
import { destroyEnemyFunc } from "./enemyController";
import { destroyLaserFunc } from "./laserController";
export const playerLaserDestroysEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  collidingEnemy: gameElement,
  collidingLaser: gameElement,
  _gameMapGrid: gameMapType
) => {
  destroyEnemyFunc(_socket, collidingEnemy, _gameMapGrid);
  destroyLaserFunc(_socket, collidingLaser, _gameMapGrid);

  return;
};
