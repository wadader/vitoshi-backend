type Hash = `0x${string & { length: 64 }}`;
type WalletAddress = `0x${string & { length: 40 }}`;

function isHash(value: string): value is Hash {
  return /^0x[a-fA-F0-9]{64}$/.test(value);
}

function isWalletAddress(value: string): value is WalletAddress {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

interface WriteGameRequestBody {
  gameType: GameType;
  txHash: Hash;
  wallet: WalletAddress;
}

interface MarkPlayerReqBody {
  playerType: PlayerType;
  gameId: number;
}

interface CreateGameRequestResponse {
  isCreateGameRequestCreated: boolean;
  gameIdentifier: string;
}

interface JoinGameRequestResponse {
  isJoinGameRequestUpdated: boolean;
  joinGameIdentifier: string;
}

interface processedGame_IDs {
  createdGame_ID: number;
  joinedGame_ID: number;
}

function isMarkPlayerReqBody(value: unknown): value is MarkPlayerReqBody {
  if (typeof value !== "object" || value === null) return false;

  const playerTypeExists =
    "playerType" in value &&
    (value.playerType === "creator" || value.playerType === "joiner");

  const gameIdExists = "gameId" in value && typeof value.gameId === "number";
  return playerTypeExists && gameIdExists;
}

function isGameRequestBody(value: unknown): value is WriteGameRequestBody {
  if (typeof value !== "object" || value === null) return false;

  const gameTypeExists = "gameType" in value && value.gameType === "wordle";
  const txHashExists =
    "txHash" in value &&
    typeof value.txHash === "string" &&
    isHash(value.txHash);
  const creatorWalletExists =
    "wallet" in value &&
    typeof value.wallet === "string" &&
    isWalletAddress(value.wallet);

  return gameTypeExists && txHashExists && creatorWalletExists;
}

type GameType = "wordle" | "minesweeper";

type PlayerType = "creator" | "joiner";

export type {
  Hash,
  WalletAddress,
  PlayerType,
  GameType,
  processedGame_IDs,
  CreateGameRequestResponse,
  JoinGameRequestResponse,
};

export { isWalletAddress, isHash, isGameRequestBody, isMarkPlayerReqBody };
