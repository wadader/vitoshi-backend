import { and, eq } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import {
  headToHeadRecords,
  joinGameRequests,
  joinedGames,
} from "../../drizzle/schema/schema";
import { PlayerType } from "../../types/headToHead";
import { getCreateGameRequest__ID_By_GameId } from "./gameRequest";

export async function insertHeadToHeadAndGetInsertedId(
  _gameID: number,
  _playerType: PlayerType,
  _playerNumber?: number
): Promise<number> {
  try {
    if (_playerType === "creator") {
      const createGameRequest_ID = await getCreateGameRequest__ID_By_GameId(
        _gameID
      );
      if (createGameRequest_ID === undefined)
        throw "game request does not exist yet";

      await drizzleDb.insert(headToHeadRecords).values({
        isHeadToHead: true,
        isCreator: true,
        isJoiner: false,
        createGameRequestId: createGameRequest_ID,
      });

      const insertedArr = await drizzleDb
        .select({ insertedId: headToHeadRecords.id })
        .from(headToHeadRecords)
        .where(eq(headToHeadRecords.createGameRequestId, createGameRequest_ID));

      if (insertedArr.length !== 1) {
        console.error(insertedArr);
        throw `creator not inserted correctly`;
      }
      return insertedArr[0].insertedId;
    } else {
      if (_playerNumber === undefined)
        throw "playerType is joiner but joiner number not specified";

      const joinedGameRequestIDArr = await drizzleDb
        .select({ joinGameRequest_Id: joinGameRequests.id })
        .from(joinGameRequests)
        .innerJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
        .where(
          and(
            eq(joinedGames.playerNumber, _playerNumber),
            eq(joinedGames.gameId, _gameID)
          )
        );

      if (joinedGameRequestIDArr.length === 0)
        throw "join game request does not exist yet";

      const joinGameRequestId = joinedGameRequestIDArr[0].joinGameRequest_Id;

      await drizzleDb.insert(headToHeadRecords).values({
        isHeadToHead: true,
        isCreator: false,
        isJoiner: true,
        joinGameRequestId: joinGameRequestId,
      });

      const insertedArr = await drizzleDb
        .select({ insertedId: headToHeadRecords.id })
        .from(headToHeadRecords)
        .where(eq(headToHeadRecords.joinGameRequestId, joinGameRequestId));

      if (insertedArr.length !== 1) throw "not inserted correctly";
      return insertedArr[0].insertedId;
    }
  } catch (e) {
    console.error("insertHeadToHeadAndGetInsertedId-error:", e);
    throw e;
  }
}

export async function isHeadToHeadInserted(
  _gameID: number,
  _playerType: PlayerType,
  _playerNumber?: number
): Promise<boolean> {
  try {
    if (_playerType === "creator") {
      const createGameRequest_ID = await getCreateGameRequest__ID_By_GameId(
        _gameID
      );
      if (createGameRequest_ID === undefined)
        throw "game request does not exist yet";

      const insertedArr = await drizzleDb
        .select({ insertedId: headToHeadRecords.id })
        .from(headToHeadRecords)
        .where(eq(headToHeadRecords.createGameRequestId, createGameRequest_ID));

      if (insertedArr.length === 0) return false;
      return true;
    } else {
      if (_playerNumber === undefined)
        throw "playerType is joiner but joiner number not specified";

      const headToHeadRecordsArr = await drizzleDb
        .select({
          headToHeadRecordsId: headToHeadRecords.id,
          joinGameRequestId: joinGameRequests.id,
          joinedGamesId: joinedGames.id,
        })
        .from(headToHeadRecords)
        .innerJoin(
          joinGameRequests,
          eq(joinGameRequests.id, headToHeadRecords.joinGameRequestId)
        )
        .innerJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
        .where(
          and(
            eq(joinedGames.playerNumber, _playerNumber),
            eq(joinedGames.gameId, _gameID)
          )
        );

      if (headToHeadRecordsArr.length === 0) return false;
      return true;
    }
  } catch (e) {
    console.error("insertHeadToHeadAndGetInsertedId-error:", e);
    throw e;
  }
}
