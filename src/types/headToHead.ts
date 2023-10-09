type Hash = `0x${string & { length: 64 }}`;
type Wallet = `0x${string & { length: 40 }}`;

function isHash(value: string): value is Hash {
  return /^0x[a-fA-F0-9]{64}$/.test(value);
}

function isWallet(value: string): value is Wallet {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

interface CreateGameRequestBody {
  gameType: GameType;
  txHash: Hash;
  creatorWallet: Wallet;
}

interface CreateGameRequestResponse {
  createGameRequestCreated: boolean;
  gameIdentifier: string;
}

function isCreateGameRequestBody(value: any): value is CreateGameRequestBody {
  if (typeof value !== "object" || value === null) return false;

  const gameTypeExists = "gameType" in value && value.gameType === "wordle";
  const txHashExists = "txHash" in value && isHash(value.txHash);
  const creatorWalletExists =
    "creatorWallet" in value && isWallet(value.creatorWallet);

  return gameTypeExists && txHashExists && creatorWalletExists;
}

type GameType = "wordle" | "minesweeper";

export type {
  Hash,
  Wallet,
  CreateGameRequestBody,
  GameType,
  CreateGameRequestResponse,
};

export { isWallet, isHash, isCreateGameRequestBody };
