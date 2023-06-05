interface ActiveTetriminoState {
  shape: TetrominoShapes;
  rotationIndex: number;
  cellOnGrid: Grid;
}

interface Score {
  total_score: number;
  play_time: number;
}

interface Created {
  gameId: number;
  gameIdentifier: Buffer;
}

type Row = (TetrominoColors | null)[];
type Grid = Row[];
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
  rotations: TetrominoArray[];
  color: TetrominoColors;
}

type Actions = "rotate" | "moveLeft" | "moveRight";

export type {
  Score,
  Created,
  Row,
  Grid,
  Tetromino,
  TetrominoShapes,
  ActiveTetriminoState,
  Actions,
};

const TETROMINOES: {
  [Key in TetrominoShapes]: Tetromino;
} = {
  I: {
    rotations: [
      [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      [
        [0, 0, 1, 0],
        [0, 0, 1, 0],
        [0, 0, 1, 0],
        [0, 0, 1, 0],
      ],
    ],
    color: "Cyan",
  },
  O: {
    rotations: [
      [
        [1, 1],
        [1, 1],
      ],
    ],
    color: "Yellow",
  },
  T: {
    rotations: [
      [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0],
      ],
      [
        [0, 1, 0],
        [0, 1, 1],
        [0, 1, 0],
      ],
      [
        [0, 0, 0],
        [1, 1, 1],
        [0, 1, 0],
      ],
      [
        [0, 1, 0],
        [1, 1, 0],
        [0, 1, 0],
      ],
    ],
    color: "Purple",
  },
  S: {
    rotations: [
      [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0],
      ],
      [
        [0, 1, 0],
        [0, 1, 1],
        [0, 0, 1],
      ],
      [
        [0, 0, 0],
        [0, 1, 1],
        [1, 1, 0],
      ],
      [
        [1, 0, 0],
        [1, 1, 0],
        [0, 1, 0],
      ],
    ],
    color: "Green",
  },
  Z: {
    rotations: [
      [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0],
      ],
      [
        [0, 0, 1],
        [0, 1, 1],
        [0, 1, 0],
      ],
      [
        [0, 0, 0],
        [1, 1, 0],
        [0, 1, 1],
      ],
      [
        [0, 1, 0],
        [1, 1, 0],
        [1, 0, 0],
      ],
    ],
    color: "Red",
  },
  J: {
    rotations: [
      [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0],
      ],
      [
        [0, 1, 1],
        [0, 1, 0],
        [0, 1, 0],
      ],
      [
        [0, 0, 0],
        [1, 1, 1],
        [0, 0, 1],
      ],
      [
        [0, 1, 0],
        [0, 1, 0],
        [1, 1, 0],
      ],
    ],
    color: "Blue",
  },
  L: {
    rotations: [
      [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0],
      ],
      [
        [0, 1, 0],
        [0, 1, 0],
        [0, 1, 1],
      ],
      [
        [0, 0, 0],
        [1, 1, 1],
        [1, 0, 0],
      ],
      [
        [1, 1, 0],
        [0, 1, 0],
        [0, 1, 0],
      ],
    ],
    color: "Orange",
  },
};

export { TETROMINOES };
