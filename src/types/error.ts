export interface ErrorI extends Error {
  status?: number;
}

export interface NoGameForContestant {
  message: "no game found for contestant";
  game:
    | "pairs"
    | "slider"
    | "minesweeper"
    | "skippingStones"
    | "tetris"
    | "wheresVitoshi"
    | "wordle";
}
