export interface scoredPayloadI {
  contestant: number;
  userAddress: string;
  userTetrisGameId: number;
  rowsCleared: number;
}

export interface basePayloadI {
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
