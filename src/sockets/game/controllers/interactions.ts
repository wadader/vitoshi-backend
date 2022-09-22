import { printMap } from "./playerController";

import {
  enemyI,
  gameElement,
  gameMapType,
  hasEmitObjectI,
  laserI,
} from "../../types";
import { destroyEnemyFunc } from "./enemiesController";
import { destroyLaserFunc } from "./laserController";

export const playerLaserDestroysEnemy = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedGameLasersArr: (null | laserI)[],
  _laserIndex: number,
  _selectedGameEnemiesArr: (null | enemyI)[],
  _enemyIndex: number,
  _selectedGameMapArr: gameMapType,
  colliding: { collidingX: number; collidingY: number }
) => {
  // _selectedGameMapArr[colliding.collidingX][colliding.collidingY] = null;

  const collidingEnemy = _selectedGameEnemiesArr[_enemyIndex];

  const collidingLaser = _selectedGameLasersArr[_laserIndex];

  if (collidingEnemy && collidingLaser) {
    console.log(
      "destroying laser at index:" +
        _laserIndex +
        " -- and enemt at index:" +
        _enemyIndex
    );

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
  } else {
    console.log("one colliding element is already destroyed");
  }
};

export const playerLaserDestroysEnemyNew = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  _selectedGameLasersArr: (null | laserI)[],
  _laserIndex: number,
  _selectedGameEnemiesArr: (null | enemyI)[],
  _enemyIndex: number,
  _selectedGameMapArr: gameMapType,
  colliding: { collidingX: number; collidingY: number }
) => {
  const collidingLaser = _selectedGameLasersArr[_laserIndex];
  if (collidingLaser) {
    collidingLaser.isBeingDestroyed = true;
    _selectedGameMapArr[collidingLaser.position.x][collidingLaser.position.y] =
      null;
    _selectedGameLasersArr[_laserIndex] = null;
    // _socket.emit("destroyLaser", {
    //   _laserIndex,
    // });
  } else {
    console.log("laser at index:" + _laserIndex + "already destroyed");
  }

  const collidingEnemy = _selectedGameEnemiesArr[_enemyIndex];
  if (collidingEnemy) {
    collidingEnemy.isBeingDestroyed = true;
    _selectedGameMapArr[collidingEnemy.position.x][collidingEnemy.position.y] =
      null;
    _selectedGameEnemiesArr[_enemyIndex] = null;

    _socket.emit("destroyEnemy", {
      _enemyIndex,
    });
  } else {
    console.log("enemy at index:" + _enemyIndex + "already destroyed");
  }
};
