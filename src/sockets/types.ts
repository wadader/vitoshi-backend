export interface ServerToClientEvents {
  updatePlayerPosition: (newPlayerPosition: playerPositionI) => void;
  createLaser: (createdLaser: {
    laserIndex: number;
    laserPosition: laserPositionI;
  }) => void;
  createEnemy: (createdEnemy: {
    enemyIndex: number;
    enemyPosition: enemyPositionI | null;
  }) => void;
}

export interface ClientToServerEvents {
  movePlayerLeft: () => void;
  movePlayerRight: () => void;
  fireLaser: () => void;
}

export interface InterServerEvents {
  ping: () => void;
}

export interface SocketData {
  player_id: number;
}

export interface playerPositionI {
  playerCurrentX: number;
  playerCurrentY: number;
}

interface laserPositionI {
  x: number;
  y: number;
}

export interface laserI {
  position: laserPositionI;
  isBeingDestroyed: boolean;
}

interface enemyPositionI {
  x: number;
  y: number;
}

export interface enemyI {
  position: enemyPositionI;
    isBeingDestroyed: boolean;
}

export interface gameElement {
  elementType: "enemy" | "laser" | "player";
  elementIndex: number;
  elementPosition: {
    x: number;
    y: number;
  };
  isActive: boolean;
}

// export interface gameMapObject {
//   gameMapArr: gameMapType;
// }

export type gameMapType = (gameElement | null)[][];

export interface hasEmitObjectI {
  emit: any;
}

export interface isGeneratingEnemiesObjI {
  isGeneratingEnemies: boolean;
}
