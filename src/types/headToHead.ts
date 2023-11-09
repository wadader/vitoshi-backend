import { MySqlTransaction } from "drizzle-orm/mysql-core";
import { createGameRequests, joinGameRequests } from "../drizzle/schema/schema";
import {
  MySql2PreparedQueryHKT,
  MySql2QueryResultHKT,
} from "drizzle-orm/mysql2";
import { ExtractTablesWithRelations } from "drizzle-orm";
import { HigherNumberDetails, HigherNumberScoreObject } from "./higherNumber";
import { WordleGameDetails, WordleScoreObject } from "./wordle";

type Hash = `0x${string & { length: 64 }}`;
type WalletAddress = `0x${string & { length: 40 }}`;

function isHash(value: string): value is Hash {
  return /^0x[a-fA-F0-9]{64}$/.test(value);
}

function isWalletAddress(value: string): value is WalletAddress {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

interface CreateGameRequestBody {
  gameType: GameType;
  txHash: Hash;
  wallet: WalletAddress;
}

interface JoinGameRequestBody {
  gameType: GameType;
  txHash: Hash;
  wallet: WalletAddress;
}

interface HeadToHeadReqBody {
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

interface twoPlayerGame_IDs {
  createdGame_ID: number;
  joinedGame_ID: number;
}

function isHeadToHeadReqBody(value: unknown): value is HeadToHeadReqBody {
  if (typeof value !== "object" || value === null) return false;

  const playerTypeExists =
    "playerType" in value &&
    (value.playerType === "creator" || value.playerType === "joiner");

  const gameIdExists = "gameId" in value && typeof value.gameId === "number";
  return playerTypeExists && gameIdExists;
}

function isCreateGameRequestBody(
  value: unknown
): value is CreateGameRequestBody {
  if (typeof value !== "object" || value === null) return false;

  const gameTypeExists =
    "gameType" in value &&
    typeof value.gameType === "string" &&
    isGameType(value.gameType);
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

function isJoinGameRequestBody(value: unknown): value is JoinGameRequestBody {
  if (typeof value !== "object" || value === null) return false;

  const txHashExists =
    "txHash" in value &&
    typeof value.txHash === "string" &&
    isHash(value.txHash);
  const joinerWalletExists =
    "wallet" in value &&
    typeof value.wallet === "string" &&
    isWalletAddress(value.wallet);

  return txHashExists && joinerWalletExists;
}

const GAME_TYPES_ARR = ["wordle", "higherNumber"] as const;
type GameType = (typeof GAME_TYPES_ARR)[number];

function isGameType(_str: string): _str is GameType {
  return (GAME_TYPES_ARR as readonly string[]).includes(_str);
}

type PlayerType = "creator" | "joiner";

interface DatabaseRowWithID {
  id: number;
}

type CreateGameRequest = typeof createGameRequests.$inferSelect;
type JoinGameRequest = typeof joinGameRequests.$inferSelect;

type DbRow<
  T extends DatabaseRowWithID,
  U extends DatabaseRowWithID,
  TKey1 extends string,
  TKey2 extends string
> = {
  [P in TKey1]: T;
} & {
  [P in TKey2]: U | null;
};

type Tx = MySqlTransaction<
  MySql2QueryResultHKT,
  MySql2PreparedQueryHKT,
  typeof import("../drizzle/schema/schema"),
  ExtractTablesWithRelations<typeof import("../drizzle/schema/schema")>
>;

("../");

enum WinningPlayer {
  None = 0,
  Creator = 1,
  Joiner = 2,
}

/// head to head play request types

interface AuthenticatedRequest {
  userAddress: WalletAddress;
}

interface HeadToHeadPlayRequest extends AuthenticatedRequest {
  headToHeadRecordId: number;
  scoreObject: unknown;
}

function isHeadToHeadPlayRequest(_obj: unknown): _obj is HeadToHeadPlayRequest {
  return (
    typeof _obj === "object" &&
    _obj !== null &&
    "headToHeadRecordId" in _obj &&
    typeof _obj.headToHeadRecordId === "number" &&
    "scoreObject" in _obj
  );
}

type MatchingGamesArr = {
  isCreator: boolean;
  isJoiner: boolean;
  score: number | null;
  headToHeadId: number;
  joinGameIdentifier: string | null;
  createGameIdentifier: string | null;
  creatorWallet: string | null;
  joinerWallet: string | null;
}[];

type ValidationResults = inValidHeadToHeadplay | isValidHeadToHeadPlay;

interface inValidHeadToHeadplay {
  isValid: false;
}

interface isValidHeadToHeadPlay {
  isValid: true;
  details: HeadToHeadDetails;
}

interface HeadToHeadDetails {
  headToHeadRecordId: number;
  userAddress: WalletAddress;
  numberOfPlayers: number;
  scGameID: number;
  gameDetails: GameDetails;
}

type GameDetails = HigherNumberDetails | WordleGameDetails;

export type {
  Hash,
  WalletAddress,
  PlayerType,
  GameType,
  twoPlayerGame_IDs,
  CreateGameRequestResponse,
  JoinGameRequestResponse,
  DatabaseRowWithID,
  DbRow,
  CreateGameRequest,
  JoinGameRequest,
  Tx,
  HeadToHeadPlayRequest,
  MatchingGamesArr,
  ValidationResults,
  HeadToHeadDetails,
  GameDetails,
};

export {
  isWalletAddress,
  isHash,
  isCreateGameRequestBody,
  isJoinGameRequestBody,
  isHeadToHeadReqBody,
  GAME_TYPES_ARR,
  isGameType,
  isHeadToHeadPlayRequest,
  WinningPlayer,
};
