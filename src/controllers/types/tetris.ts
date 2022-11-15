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
