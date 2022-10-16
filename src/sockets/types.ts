export interface ServerToClientEvents {
  updatePlayerPosition: (newPlayerPosition: playerPositionI) => void;

  createLaser: (createdLaser: {
    laserIndex: number;
    laserPosition: positionI;
  }) => void;

  createEnemy: (createdEnemy: {
    enemyIndex: number;
    enemyPosition: positionI;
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
  isGameActiveObj: isGameActiveI;
  gamePlayerPosition: playerPositionI;
  socketId: string;
  isFiringLaser: boolean;
  isMovingPlayer: boolean;
  startTime:  number;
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

export interface isGameActiveI {
  isGameActive: boolean;
}

export interface playerPositionI {
  playerCurrentX: number;
  playerCurrentY: number;
}

interface positionI {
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
