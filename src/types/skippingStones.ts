export interface CompletedSkippingStonesRecord {
  did_pass: boolean;
  user_address: boolean;
  contestant: number;
  score: number;
}

export type CardNumbers = { card_number: number }[];

export type ContestantScore = { score: number; did_pass: boolean };

export type IsRunning = [{ is_skipping_stones_running: boolean }];
