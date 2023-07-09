export interface WordleRecord {
  user_address: string;
  word: string;
  is_wordle_running: boolean;
  attempts: number;
  start_time: number;
  end_time?: number;
  play_time?: number;
  has_user_won?: boolean;
}

export interface Word {
  value: string;
  checked: boolean;
  correct: boolean;
  is_in_word: boolean | "isAlsoCorrect";
}

export interface CompletedWordleRecord {
  user_address: string;
  attempts: number;
  play_time: BigInt;
}

export type TimeFrame = "daily" | "weekly" | "all";
