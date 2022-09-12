export interface ServerToClientEvents {
  updatePlayerPosition: (newPlayerPosition: playerPositionI) => void;
  createLaser: (createdLaser: {
    laserIndex: number;
    laserPosition: laserPositionI;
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

export interface laserPositionI {
  laserX: number;
  laserY: number;
}

export interface hasEmitObjectI {
  emit: any;
}
