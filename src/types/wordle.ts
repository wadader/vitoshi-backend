import { ResultSetHeader } from "mysql2";
import { ProfileRecordWithFilename, ProfileRecordWithLocation } from "./player";

interface HighScore {
  user_address: string;
  word: string;
  attempts: number;
  playTimeInSeconds: string;
  startDate: string;
  has_user_won: boolean;
  play_time?: number;
  start_time?: BigInt;
}

interface HighScore {
  user_address: string;
  word: string;
  attempts: number;
  playTimeInSeconds: string;
  startDate: string;
  has_user_won: boolean;
  play_time?: number;
  start_time?: BigInt;
}

interface AttemptedWordChar {
  value: string;
  checked: boolean;
  correct: boolean;
  is_in_word: boolean;
  cancelled?: boolean;
}

interface WordleResultBase extends ResultSetHeader {
  attempts: number;
  play_time: BigInt;
}

interface WordleResultRecord extends WordleResultBase {
  normalized_score: number;
}

interface WordleResultNormalized extends WordleResultBase {
  score: string;
}

type CompletedWordleRecord = WordleResultRecord & ProfileRecordWithLocation;

type CompletedWordle = WordleResultNormalized & ProfileRecordWithFilename & {};

type TimeFrame = "daily" | "weekly" | "all";

interface GameStatus {
  game_already_over: boolean;
  attempts: number;
  user_won?: boolean;
  responseArr?: AttemptedWordChar[];
}

interface LetterInformation {
  correct: number;
  is_in_word: number;
  total: number;
}

interface AttemptedWord {
  [key: string]: LetterInformation | undefined;
}

interface CorrectWord {
  [key: string]: number;
}

interface WordleWordInformation {
  wordleId: number;
  attemptedWord: string;
}

type WordAndAttempts = [{ word: string; attempts: number }];

type IsWordleRunning = [{ is_wordle_running: boolean }];

type Start_Time = [{ start_time: number }];

export type {
  WordleResultRecord,
  AttemptedWordChar,
  CompletedWordleRecord,
  CompletedWordle as CompletedWordleWithFilename,
  TimeFrame,
  GameStatus,
  AttemptedWord,
  CorrectWord,
  WordleWordInformation,
  WordAndAttempts,
  HighScore,
  IsWordleRunning,
  Start_Time,
};
