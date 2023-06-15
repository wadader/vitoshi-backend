import { CompletedWheresVitoshiOrWordleRecord } from "./wheresVitoshi";

export interface WordleRecord {
  user_address: string;
  word: string;
  contestant: number;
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
  is_in_word?: null | boolean;
}

export interface CompletedWordleRecord
  extends CompletedWheresVitoshiOrWordleRecord {
  attempts: number;
}
