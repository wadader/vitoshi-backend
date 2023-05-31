interface TetrisScore {
  total_score: number;
  play_time: number;
}

interface TetrisCreated {
  gameId: number;
  gameIdentifier: Buffer;
}

type TetrisGrid = Array<Array<string | null>>;
type TetrominoArray = ReadonlyArray<ReadonlyArray<number>>;

// Define the TetrominoShapes type
type TetrominoShapes = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

// Define the TetrominoColors type
type TetrominoColors =
  | "Cyan"
  | "Yellow"
  | "Purple"
  | "Green"
  | "Red"
  | "Blue"
  | "Orange";

interface Tetromino {
  shape: TetrominoArray;
  color: TetrominoColors;
}

export type {
  TetrisScore,
  TetrisCreated,
  TetrisGrid,
  Tetromino,
  TetrominoShapes,
};

const TETROMINOES: {
  [Key in TetrominoShapes]: Tetromino;
} = {
  I: {
    shape: [[1, 1, 1, 1]], // I shape
    color: "Cyan",
  },
  O: {
    shape: [
      [1, 1],
      [1, 1],
    ], // O shape
    color: "Yellow",
  },
  L: {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ], // L shape
    color: "Orange",
  },
  J: {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ], // J shape
    color: "Blue",
  },
  S: {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ], // S shape
    color: "Green",
  },
  T: {
    shape: [
      [1, 1, 1],
      [0, 1, 0],
    ], // T shape
    color: "Purple",
  },
  Z: {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ], // Z shape
    color: "Red",
  },
};

type Values = (typeof TETROMINOES)[TetrominoShapes];

export { TETROMINOES };
