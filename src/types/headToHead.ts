import { MySqlTransaction } from "drizzle-orm/mysql-core";
import { createGameRequests, joinGameRequests } from "../drizzle/schema/schema";
import {
  MySql2PreparedQueryHKT,
  MySql2QueryResultHKT,
} from "drizzle-orm/mysql2";
import { ExtractTablesWithRelations } from "drizzle-orm";
import { HigherNumberDetails } from "./higherNumber";
import { WordleCreatedInTxDetails, WordleGameDetails } from "./wordle";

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
  private?: PrivateGame;
}

interface PrivateGame {
  isPrivate: true;
  joinerAddress: WalletAddress;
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

interface ValidatedQueryParams {
  gameID?: number;
  creatorNftContract?: string;
  joinerNftContract?: string;
  creatorWalletAddress?: string;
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
  const walletExists =
    "wallet" in value &&
    typeof value.wallet === "string" &&
    isWalletAddress(value.wallet);

  const privateExistsOrOmitted =
    !("private" in value) ||
    ("private" in value &&
      typeof value.private === "object" &&
      value.private !== null &&
      "isPrivate" in value.private &&
      value.private.isPrivate === true &&
      "joinerAddress" in value.private &&
      typeof value.private.joinerAddress === "string" &&
      isWalletAddress(value.private.joinerAddress));

  return (
    gameTypeExists && txHashExists && walletExists && privateExistsOrOmitted
  );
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

enum WinStatus {
  None,
  CreatorWin,
  JoinerWin,
  Draw,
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
  score: number | null;
  isGameComplete: boolean;
  headToHeadId: number;
  numberOfPlayers: number | null;
  isCreator: boolean;
  isJoiner: boolean;
  createGameIdentifier: string | null;
  joinGameIdentifier: string | null;
  creatorWallet: string | null;
  joinerWallet: string | null;
}[];

interface WinnerObj {
  winningGame: MatchingGamesArr[number];
  isTied: false;
}

interface DrawObj {
  isTied: true;
}

interface HeadToHeadScores {
  address: string;
  profileName: string;
  score: number;
}

type GameCompleteObj = WinnerObj | DrawObj;

type ValidationResults = inValidHeadToHeadplay | isValidHeadToHeadPlay;

interface GameAwaitingJoiner {
  gameID: number;
  creator: {
    wallet: WalletAddress;
    nftContract: WalletAddress;
    nftID: number;
  };
  joiner: {
    nftContract: WalletAddress;
  };
}

type OpenGames = {
  private: GameAwaitingJoiner[];
  public: GameAwaitingJoiner[];
};

interface inValidHeadToHeadplay {
  isValid: false;
}

interface isValidHeadToHeadPlay {
  isValid: true;
  headToHeadDetails: HeadToHeadDetails;
}

interface HeadToHeadDetails {
  headToHeadRecordId: number;
  userAddress: WalletAddress;
  numberOfPlayers: number;
  gameID: number;
  gameDetails: GameDetails;
}

interface DetailsForWinner {
  gameType: GameType;
  numberOfPlayers: number;
  gameID: number;
  headToHeadId: number;
}

type GameDetails = HigherNumberDetails | WordleGameDetails;

type CreatedInTxDetails = WordleCreatedInTxDetails | null;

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
  DetailsForWinner,
  GameCompleteObj,
  WinnerObj,
  HeadToHeadScores,
  CreatedInTxDetails,
  OpenGames,
  ValidatedQueryParams,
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
  WinStatus,
};
