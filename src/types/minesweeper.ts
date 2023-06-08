interface CompletedMinesweeperRecord {
  score: number;
  play_time: number;
  user_address: string;
  contestant: number;
}

interface Score {
  score: number;
  play_time: number;
}

interface FlagZoneArgs {
  remove: boolean;
  x: number;
  y: number;
}

interface Coords {
  x: number;
  y: number;
}

interface MinesweeperGameData {
  score: number | null;
  player_board: string;
  full_board: string;
}

interface ExtendedData extends MinesweeperGameData {
  time_when_created: number;
}

type BoardRow = number[]; // Represents a single row in the board
type Board = BoardRow[]; // Represents the entire board

export type {
  CompletedMinesweeperRecord,
  Score,
  FlagZoneArgs,
  MinesweeperGameData,
  Board,
  ExtendedData,
  Coords,
};

export function isCoords(obj: any): obj is Coords {
  return typeof obj === "object" && "x" in obj && "y" in obj;
}

export function isFlagZoneArgs(obj: any): obj is FlagZoneArgs {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "remove" in obj &&
    typeof obj.remove === "boolean" &&
    "x" in obj &&
    typeof obj.x === "number" &&
    "y" in obj &&
    typeof obj.y === "number"
  );
}
