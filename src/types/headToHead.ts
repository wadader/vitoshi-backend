type Hash = `0x${string & { length: 64 }}`;
type CreatorWallet = `0x${string & { length: 40 }}`;

function isHash(value: string): value is Hash {
  return /^0x[a-fA-F0-9]{64}$/.test(value);
}

function isCreatorWallet(value: string): value is CreatorWallet {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

interface CreateGameRequestBody {
  gameType: GameType;
  txHash: Hash;
  creatorWallet: CreatorWallet;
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
    "creatorWallet" in value && isCreatorWallet(value.creatorWallet);

  return gameTypeExists && txHashExists && creatorWalletExists;
}

type GameType = "wordle" | "minesweeper";

export type {
  Hash,
  CreatorWallet,
  CreateGameRequestBody,
  GameType,
  CreateGameRequestResponse,
};

export { isCreatorWallet, isHash, isCreateGameRequestBody };
