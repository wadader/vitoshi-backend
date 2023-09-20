export interface CompletedWheresVitoshiOrWordleRecord {
  user_address: string;
  contestant: number;
  play_time: bigint;
}

export interface CompletedWheresVitoshiRecord
  extends CompletedWheresVitoshiOrWordleRecord {
  guesses: number;
}

export interface WheresVitoshiRecord {
  user_address: string;
  contestant: number;
  img_num: number;
  is_wheres_vitoshi_running: boolean;
  guesses: number;
  start_time: number;
  end_time?: number;
  play_time?: number;
}

export interface WheresVitoshiGuessReq {
  guess: wheresVitoshiGuessPointsI;
  gameId: number;
  userAddress: string;
}

interface wheresVitoshiGuessPointsI {
  placedX: number;
  placedY: number;
  imgFromTop: number;
  imgFromLeft: number;
  Hratio: number;
  Wratio: number;
}

export type GameScore = [{ guesses: number; play_time: number | null }];

export type Start_Time = [{ start_time: number }];

export type ImgNum = [{ img_num: number }];

export function isWheresVitoshiGuessReq(
  obj: any
): obj is WheresVitoshiGuessReq {
  return (
    typeof obj === "object" &&
    obj.guess !== undefined &&
    isWheresVitoshiGuessPointsI(obj.guess) &&
    obj.userAddress &&
    typeof obj.userAddress === "string" &&
    obj.gameId !== undefined &&
    typeof obj.gameId === "number"
  );
}

function isWheresVitoshiGuessPointsI(
  obj: any
): obj is wheresVitoshiGuessPointsI {
  return (
    typeof obj === "object" &&
    obj.placedX !== undefined &&
    typeof obj.placedX === "number" &&
    obj.placedY !== undefined &&
    typeof obj.placedY === "number" &&
    obj.imgFromTop !== undefined &&
    typeof obj.imgFromTop === "number" &&
    obj.imgFromLeft !== undefined &&
    typeof obj.imgFromLeft === "number" &&
    obj.Hratio !== undefined &&
    typeof obj.Hratio === "number" &&
    obj.Wratio !== undefined &&
    typeof obj.Wratio === "number"
  );
}
