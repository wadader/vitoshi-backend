export interface ServerToClientEvents {
  updatePlayerPosition: (newPlayerPosition: playerPositionI) => void;

  createLaser: (createdLaser: {
    laserIndex: number;
    laserPosition: position;
  }) => void;

  createEnemy: (createdEnemy: {
    enemyIndex: number;
    enemyPosition: position;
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

export interface allGamesObjectI {
  [key: string]: gameObjectI;
}

export interface gameObjectI {
  gameMapGrid: gameMapType;
  lasersIndexObject: lasersIndexObjectI;
  enemiesIndexObject: enemiesIndexObjectI;
  scoreObject: scoreObjectI;
  isGeneratingEnemiesObject: isGeneratingEnemiesObjI;
  gamePlayerPosition: playerPositionI;
}

export type gameMapType = (gameElement | null)[][];

export interface lasersIndexObjectI {
  lasersIndex: number;
}

export interface enemiesIndexObjectI {
  enemiesIndex: number;
}

export interface scoreObjectI {
  score: number;
}

export interface isGeneratingEnemiesObjI {
  isGeneratingEnemies: boolean;
}

export interface playerPositionI {
  playerCurrentX: number;
  playerCurrentY: number;
}

interface position {
  x: number;
  y: number;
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

export interface socketBaseI {
  emit: any;
  disconnect: Function;
}
