export interface TetrisCreated {
  createdTetrisGameId: number;
  gameIdentifier: Buffer;
}

export interface TetrisTimeouts {
  timeoutGeneratedAfterXSeconds: number;
  timeoutDroppedAfterYSeconds: number;
  gameTotalTimeInSeconds: number;
}

export interface ScorePayload {
  userTetrisGameId: number;
  rowsCleared: number;
}

export interface SocketUserDetails {
  contestant: number;
  userAddress: string;
}

export type scoreAddedType = 40 | 100 | 300 | 1200;

export enum scoreToAddEnum {
  oneRowCleared = 40,
  twoRowsCleared = 100,
  threeRowsCleared = 300,
  fourRowsCleared = 1200,
}

export interface CompletedTetrisRecord {
  user_address: string;
  contestant: number;
  play_time: number;
  total_score: number;
}
