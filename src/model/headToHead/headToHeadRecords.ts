import { drizzleDb } from "../../database/database";
import { headToHeadRecords } from "../../drizzle/schema/schema";
import { PlayerType } from "../../types/headToHead";
import {
  getCreatedGame_Id_By_gameId,
  getGameReqBy_GameId,
} from "./gameRequest";

export async function createHeadToHeadRecord(
  _gameID: number,
  _playerType: PlayerType
) {
  const x = await getGameReqBy_GameId(_gameID);

  const l = await getCreatedGame_Id_By_gameId(_gameID);

  if (_playerType === "creator") {
    drizzleDb
      .insert(headToHeadRecords)
      .values({ isHeadToHead: true, isCreator: true, isJoiner: false });
  }
}
