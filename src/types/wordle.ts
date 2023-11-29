import { ResultSetHeader } from "mysql2";
import { ProfileRecordWithFilename, ProfileRecordWithLocation } from "./player";
import { VALID_GUESSES_MAP } from "../controllers/games/wordle/utils";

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

interface WordleStartResponse {
  status: true;
  wordleGameId: number;
  gameTimeInSeconds: number;
  startTime: number;
}

interface WordleGameStatus {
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

interface WordleScoreObject {
  user_word_arr: AttemptedWordChar[];
  word: string;
}

export function isAttemptWordleObj(_obj: unknown): _obj is WordleScoreObject {
  return (
    typeof _obj === "object" &&
    _obj !== null &&
    "user_word_arr" in _obj &&
    Array.isArray(_obj.user_word_arr) &&
    isWordArr(_obj.user_word_arr) &&
    "word" in _obj &&
    typeof _obj.word === "string"
  );
}

export const isWordArr = (_obj: unknown[]): _obj is AttemptedWordChar[] => {
  return (
    _obj.length > 0 &&
    _obj.every((val) => {
      return (
        typeof val === "object" &&
        val !== null &&
        "checked" in val &&
        "correct" in val &&
        "value" in val &&
        typeof val.checked === "boolean" &&
        typeof val.correct === "boolean" &&
        typeof val.value === "string"
      );
    })
  );
};

export const guessIsValid = (word: string): boolean => {
  const isValid = VALID_GUESSES_MAP.get(word.toLowerCase());
  return isValid || false;
};

interface WordleGameDetails {
  gameType: "wordle";
  scoreObject: WordleScoreObject;
}

interface CreatedWordleDetails {
  status: true;
  gameTimeInSeconds: number;
  startTime: number;
}

interface WordleCreatedInTxDetails {
  startTime: number;
}

export type {
  WordleResultRecord,
  AttemptedWordChar,
  CompletedWordleRecord,
  CompletedWordle as CompletedWordleWithFilename,
  TimeFrame,
  WordleStartResponse,
  WordleGameStatus,
  AttemptedWord,
  CorrectWord,
  WordleWordInformation,
  WordAndAttempts,
  HighScore,
  IsWordleRunning,
  Start_Time,
  WordleScoreObject,
  WordleGameDetails,
  CreatedWordleDetails,
  WordleCreatedInTxDetails,
};
