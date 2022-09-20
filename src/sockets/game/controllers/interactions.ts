import { printMap } from "./playerController";

import {
  enemyPositionI,
  gameMapType,
  hasEmitObjectI,
  laserPositionI,
} from "../../types";
import { destroyEnemyFunc } from "./enemiesController";
import { destroyLaserFunc } from "./laserController";

export const playerLaserDestroysEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedGameLasersArr: (null | laserPositionI)[],
  _laserIndex: number,
  _selectedGameEnemiesArr: (null | enemyPositionI)[],
  _enemyIndex: number,
  _selectedGameMapArr: gameMapType
) => {
  destroyEnemyFunc(
    _socket,
    _selectedGameEnemiesArr,
    _enemyIndex,
    _selectedGameMapArr
  );

  destroyLaserFunc(
    _socket,
    _selectedGameLasersArr,
    _laserIndex,
    _selectedGameMapArr
  );
};
