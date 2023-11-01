import { and, eq } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import {
  createGameRequests,
  headToHeadRecords,
  higherNumbers,
  joinGameRequests,
  joinedGames,
  players,
} from "../../drizzle/schema/schema";
import { GameType, PlayerType, Tx } from "../../types/headToHead";
import {
  getCreateGameRequest__ID_By_GameId,
  getCreateGameRequest_ID_By_Identifier,
  insertGameInTx,
} from "./gameRequest";


async function insertHeadToHeadAndGetInsertedId(
  _gameIdentifier: string,
  _playerType: PlayerType
): Promise<number> {
  try {
    if (_playerType === "creator") {
      const createGameRequest_ID = await getCreateGameRequest_ID_By_Identifier(
        _gameIdentifier
      );
      if (createGameRequest_ID === null)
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
      const joinedGameRequestIDArr = await drizzleDb
        .select({ joinGameRequest_Id: joinGameRequests.id })
        .from(joinGameRequests)
        .where(eq(joinGameRequests.joinGameIdentifier, _gameIdentifier));

      if (joinedGameRequestIDArr.length !== 1)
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
      if (createGameRequest_ID === null)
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

// this creates both the head to head game, and the head to head record
export async function createHeadToHeadGameAndReturnId(
  _gameIdentifier: string,
  _playerType: PlayerType,
  _gameType: GameType
): Promise<number | null> {
  return await drizzleDb.transaction(async (tx) => {
    const headToHeadIdObj = await createHeadToHeadInTx(
      _gameIdentifier,
      _playerType,
      tx
    );
    if (!headToHeadIdObj) {
      tx.rollback();
      return null;
    }

    const headToHeadId = headToHeadIdObj.insertedId;

    const playerId = await getPlayerId(_gameIdentifier, _playerType, tx);

    if (playerId === null) {
      tx.rollback();
      return null;
    }

    await insertGameInTx(_gameType, headToHeadId, playerId, tx);

    return headToHeadId;
  });
}

async function createHeadToHeadInTx(
  _gameIdentifier: string,
  _playerType: PlayerType,
  tx: Tx
): Promise<{ insertedId: number } | null> {
  const isCreator = _playerType === "creator";
  const table = isCreator ? createGameRequests : joinGameRequests;
  const column = isCreator
    ? createGameRequests.createGameIdentifier
    : joinGameRequests.joinGameIdentifier;

  const requestId = await getRequestID(tx, table, _gameIdentifier, column);

  if (!requestId) {
    console.error(
      "createHeadToHeadAndEmit - game request not found for _gameIdentifier:",
      _gameIdentifier
    );
    tx.rollback();
    return null;
  }

  return createHeadToHeadRecord(tx, isCreator, requestId);
}

async function getWalletAddressByType(
  tx: Tx,
  _gameIdentifier: string,
  _playerType: PlayerType
): Promise<string | null> {
  let table;
  let walletColumn;
  let identifierColumn;

  if (_playerType === "creator") {
    table = createGameRequests;
    walletColumn = table.creatorWallet;
    identifierColumn = table.createGameIdentifier;
  } else {
    table = joinGameRequests;
    walletColumn = table.joinerWallet;
    identifierColumn = table.joinGameIdentifier;
  }

  const [walletObj] = await tx
    .select({ walletAddress: walletColumn })
    .from(table)
    .where(eq(identifierColumn, _gameIdentifier));

  return walletObj?.walletAddress || null;
}

async function getPlayerIdFromWallet(
  tx: Tx,
  walletAddress: string
): Promise<number | null> {
  const [playerObj]: PlayerObj[] = await tx
    .select({ playerId: players.playerId })
    .from(players)
    .where(eq(players.userAddress, walletAddress));

  return playerObj?.playerId || null;
}

async function getPlayerId(
  _gameIdentifier: string,
  _playerType: PlayerType,
  tx: Tx
): Promise<number | null> {
  const walletAddress = await getWalletAddressByType(
    tx,
    _gameIdentifier,
    _playerType
  );

  if (!walletAddress) {
    tx.rollback();
    return null;
  }

  return getPlayerIdFromWallet(tx, walletAddress);
}

async function getRequestID(
  tx: Tx,
  table: GameRequestTable,
  identifier: string,
  column: IdentifierColumn
): Promise<number | null> {
  const [requestObj]: RequestObj[] = await tx
    .select({ id: table.id })
    .from(table)
    .where(eq(column, identifier));

  return requestObj?.id || null;
}

async function createHeadToHeadRecord(
  tx: Tx,
  isCreator: boolean,
  requestId: number
): Promise<{ insertedId: number } | null> {
  const baseValues = {
    isHeadToHead: true,
    isCreator,
    isJoiner: !isCreator,
  };

  const values = isCreator
    ? { ...baseValues, createGameRequestId: requestId }
    : { ...baseValues, joinGameRequestId: requestId };

  await tx.insert(headToHeadRecords).values(values);

  const conditionColumn = isCreator
    ? headToHeadRecords.createGameRequestId
    : headToHeadRecords.joinGameRequestId;

  const [headToHeadIdObj] = await tx
    .select({ insertedId: headToHeadRecords.id })
    .from(headToHeadRecords)
    .where(eq(conditionColumn, requestId));

  return headToHeadIdObj;
}

type GameRequestTable = typeof createGameRequests | typeof joinGameRequests;

type IdentifierColumn =
  | typeof createGameRequests.createGameIdentifier
  | typeof joinGameRequests.joinGameIdentifier;

type PlayerObj = {
  playerId: number;
};

type RequestObj = {
  id: number;
};
