import { printMap } from "./playerController";

import {
  enemyI,
  gameElement,
  gameMapObject,
  gameMapType,
  hasEmitObjectI,
  laserI,
} from "../../types";
// import { destroyEnemyFunc } from "./enemiesController";
// import { destroyLaserFunc } from "./laserController";

// export const playerLaserDestroysEnemy = <SocketType extends hasEmitObjectI>(
//   _socket: SocketType,
//   _selectedGameLasersArr: (null | laserI)[],
//   _laserIndex: number,
//   _selectedGameEnemiesArr: (null | enemyI)[],
//   _enemyIndex: number,
//   _selectedGameMapObject: gameMapObject,
//   colliding: { collidingX: number; collidingY: number }
// ) => {
//   // _selectedGameMapArr[colliding.collidingX][colliding.collidingY] = null;

//   const collidingEnemy = _selectedGameEnemiesArr[_enemyIndex];

//   const collidingLaser = _selectedGameLasersArr[_laserIndex];

//   if (collidingEnemy && collidingLaser) {
//     console.log(
//       "destroying laser at index:" +
//         _laserIndex +
//         " -- and enemt at index:" +
//         _enemyIndex
//     );

//     destroyEnemyFunc(
//       _socket,
//       _selectedGameEnemiesArr,
//       _enemyIndex,
//       _selectedGameMapObject
//     );

//     destroyLaserFunc(
//       _socket,
//       _selectedGameLasersArr,
//       _laserIndex,
//       _selectedGameMapObject
//     );
//   } else {
//     console.log("one colliding element is already destroyed");
//   }
// };

export const playerLaserDestroysEnemyNew = <SocketType extends hasEmitObjectI>(
  _socket: SocketType,
  collidingEnemy: gameElement,
  collidingLaser: gameElement,
  _selectedGameMapObject: gameMapObject,
  colliding?: { collidingX: number; collidingY: number }
) => {
  if (collidingEnemy) {
    collidingEnemy.isActive = false;

    _selectedGameMapObject.gameMapArr[collidingEnemy.elementPosition.x][
      collidingEnemy.elementPosition.y
    ] = null;

    _socket.emit("destroyEnemy", {
      enemyIndex: collidingEnemy.elementIndex,
    });
  } else {
    console.log("enemy at index: " + " -- already destroyed");
  }

  if (collidingLaser) {
    collidingLaser.isActive = false;

    _selectedGameMapObject.gameMapArr[collidingLaser.elementPosition.x][
      collidingLaser.elementPosition.y
    ] = null;

    _socket.emit("destroyLaser", {
      laserIndex: collidingLaser.elementIndex,
    });
  } else {
    console.log("laser at index: " + " -- already destroyed");
  }

  return;
};
