import { and, eq, or } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import {
  createGameRequests,
  createdGames,
  gameTypes,
  headToHead,
  higherNumbers,
  joinGameRequests,
  joinedGames,
  players,
  winners,
  wordles,
} from "../../drizzle/schema/schema";
import {
  CreatedInTxDetails,
  GameType,
  HeadToHeadDetails,
  MatchingGamesArr,
  PlayerType,
  Tx,
} from "../../types/headToHead";
import {
  getCreateGameRequest__ID_By_GameId,
  insertGameInTx,
} from "./gameRequest";
import { getNotExactlyOneErrorStr } from "../higerNumber.ts/higerNumber";
import { alias } from "drizzle-orm/mysql-core";
import { ActiveGame } from "../../types/headToHead_socket";
import { env_Vars } from "../../config/config";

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
        .select({ insertedId: headToHead.id })
        .from(headToHead)
        .where(eq(headToHead.createGameRequestId, createGameRequest_ID));

      if (insertedArr.length === 0) return false;
      return true;
    } else {
      if (_playerNumber === undefined)
        throw "playerType is joiner but joiner number not specified";

      const headToHeadRecordsArr = await drizzleDb
        .select({
          headToHeadRecordsId: headToHead.id,
          joinGameRequestId: joinGameRequests.id,
          joinedGamesId: joinedGames.id,
        })
        .from(headToHead)
        .innerJoin(
          joinGameRequests,
          eq(joinGameRequests.id, headToHead.joinGameRequestId)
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
export async function createGamePairAndReturnDetails(
  _gameIdentifier: string,
  _playerType: PlayerType,
  _gameType: GameType,
  _gameID: number
): Promise<ActiveGame | null> {
  const createdPairDetails = await drizzleDb.transaction(async (tx) => {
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

    const createdDetails = await insertGameInTx(
      _gameType,
      headToHeadId,
      playerId,
      _gameID,
      tx
    );

    return { headToHeadId, createdDetails };
  });

  if (createdPairDetails === null) return null;
  let createdGameDetails = null;

  const { headToHeadId, createdDetails } = createdPairDetails;

  if (_gameType === "wordle") {
    if (createdDetails) {
      createdGameDetails = {
        gameTimeInSeconds: env_Vars.Game.WORDLE_GAMETIME_SECONDS,
        status: true,
        startTime: createdDetails.startTime,
      } as const;
    } else throw `wordle but createdDetails not available`;
  }
  return {
    headToHeadId,
    createdGameDetails,
  };
}

export async function fetchHeadToHeadDetails(
  _headToHeadId: number
): Promise<{ gameType: string; numberOfPlayers: number; scGameID: number }> {
  const cgrFromJgr = alias(createGameRequests, "cgrFromJgr");
  const createdGamesFromJgr = alias(createdGames, "createdGamesFromJgr");
  const gtFromJgr = alias(gameTypes, "gtFromJgr");

  const headToHeadDetailsQuery = drizzleDb
    .select({
      gameTypeNameForCreator: gameTypes.name,
      gameTypeNameForJoiner: gtFromJgr.name,
      numberOfPlayersForCreator: createGameRequests.numberOfPlayers,
      numberOfPlayerForJoiner: cgrFromJgr.numberOfPlayers,
      scGameIDFromCreator: createdGames.gameId,
      scGameIDFromJoiner: createdGamesFromJgr.gameId,
    })
    .from(headToHead)
    .leftJoin(
      createGameRequests,
      eq(createGameRequests.id, headToHead.createGameRequestId)
    )
    .leftJoin(createdGames, eq(createdGames.id, createGameRequests.createdGame))
    .leftJoin(gameTypes, eq(gameTypes.id, createGameRequests.gameTypeId))
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.id, headToHead.joinGameRequestId)
    )
    .leftJoin(
      cgrFromJgr,
      eq(cgrFromJgr.id, joinGameRequests.createGameRequestId)
    )
    .leftJoin(
      createdGamesFromJgr,
      eq(createdGamesFromJgr.id, cgrFromJgr.createdGame)
    )
    .leftJoin(gtFromJgr, eq(gtFromJgr.id, cgrFromJgr.gameTypeId))
    .where(eq(headToHead.id, _headToHeadId));

  const headToHeadDetails = await headToHeadDetailsQuery;

  if (headToHeadDetails.length !== 1)
    throw "game type isn't defined for this gameId";

  const {
    gameTypeNameForCreator,
    gameTypeNameForJoiner,
    numberOfPlayersForCreator,
    numberOfPlayerForJoiner,
    scGameIDFromCreator,
    scGameIDFromJoiner,
  } = headToHeadDetails[0];

  const gameTypeName = gameTypeNameForCreator ?? gameTypeNameForJoiner;
  const numberOfPlayers = numberOfPlayersForCreator ?? numberOfPlayerForJoiner;
  const scGameID = scGameIDFromCreator ?? scGameIDFromJoiner;

  if (!gameTypeName || numberOfPlayers === null || scGameID == null)
    throw `fetchHeadToHeadDetails-error:invalid headToHead ID:${_headToHeadId}`;

  return {
    gameType: gameTypeName,
    numberOfPlayers,
    scGameID,
  };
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

  await tx.insert(headToHead).values(values);

  const conditionColumn = isCreator
    ? headToHead.createGameRequestId
    : headToHead.joinGameRequestId;

  const [headToHeadIdObj] = await tx
    .select({ insertedId: headToHead.id })
    .from(headToHead)
    .where(eq(conditionColumn, requestId));

  return headToHeadIdObj;
}

export async function getMatchingHeadToHeadGames(
  _gamePk: number,
  gameTable: typeof higherNumbers | typeof wordles,
  pkColumn: typeof higherNumbers.id | typeof wordles.wordleId,
  scoreCol:
    | typeof higherNumbers.submittedNumber
    | typeof wordles.normalizedScore,
  isGameCompleteCol:
    | typeof wordles.isWordleComplete
    | typeof higherNumbers.isHigherNumberComplete
) {
  // TODO you might be able to replace the separate database calls with one query; if the subquery I tried at the oither place worked. Can implement here.

  const gameIdArr = await drizzleDb
    .select({
      join_GameId: joinedGames.gameId,
      create_GameId: createdGames.gameId,
    })
    .from(gameTable)
    .innerJoin(headToHead, eq(headToHead.id, gameTable.headToHeadId))
    .leftJoin(
      createGameRequests,
      eq(createGameRequests.id, headToHead.createGameRequestId)
    )
    .leftJoin(createdGames, eq(createdGames.id, createGameRequests.createdGame))
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.id, headToHead.joinGameRequestId)
    )
    .leftJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
    .where(eq(pkColumn, _gamePk));

  if (gameIdArr.length !== 1) return;

  const gameId = gameIdArr[0].create_GameId ?? gameIdArr[0].join_GameId;

  if (gameId === null) return;

  const matchingGames = await drizzleDb
    .select({
      score: scoreCol,
      isGameComplete: isGameCompleteCol,
      headToHeadId: headToHead.id,
      numberOfPlayers: createGameRequests.numberOfPlayers,
      isCreator: headToHead.isCreator,
      isJoiner: headToHead.isJoiner,
      createGameIdentifier: createGameRequests.createGameIdentifier,
      joinGameIdentifier: joinGameRequests.joinGameIdentifier,
      creatorWallet: createGameRequests.creatorWallet,
      joinerWallet: joinGameRequests.joinerWallet,
    })
    .from(gameTable)
    .innerJoin(headToHead, eq(headToHead.id, gameTable.headToHeadId))
    .leftJoin(
      createGameRequests,
      eq(createGameRequests.id, headToHead.createGameRequestId)
    )
    .leftJoin(createdGames, eq(createdGames.id, createGameRequests.createdGame))
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.id, headToHead.joinGameRequestId)
    )
    .leftJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
    .where(or(eq(createdGames.gameId, gameId), eq(joinedGames.gameId, gameId)));
  return matchingGames;
}

export async function completeGameAndGetWinner(
  _matchingGames: MatchingGamesArr,
  _gameType: GameType
): Promise<
  { winningGame: MatchingGamesArr[number]; isTied: false } | { isTied: true }
> {
  let winningOrder: WinningOrder;

  switch (_gameType) {
    case "higherNumber":
      winningOrder = "highestScoreWins";
      break;

    case "wordle":
      winningOrder = "highestScoreWins";
      break;

    default:
      throw `${_gameType} not implemented yet`;
  }

  const winnerObject = calculateWinner(_matchingGames, winningOrder);

  // all head to heads will lead to the same createGameReq
  const headToHeadId = _matchingGames[0].headToHeadId;

  const createdGameRequestIdArr = await drizzleDb
    .select({
      createGameReqId: headToHead.createGameRequestId,
      joinGameCreateGameReqId: joinGameRequests.createGameRequestId,
    })
    .from(headToHead)
    .leftJoin(
      createGameRequests,
      eq(createGameRequests.id, headToHead.createGameRequestId)
    )
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.id, headToHead.joinGameRequestId)
    )
    .where(eq(headToHead.id, headToHeadId));

  const createdGameReqId =
    createdGameRequestIdArr[0].createGameReqId ??
    createdGameRequestIdArr[0].joinGameCreateGameReqId;

  if (createdGameReqId == null) throw "invalid winner";

  const isGameTied = !winnerObject.isWinner;

  await drizzleDb
    .update(createGameRequests)
    .set({ isGameCompleted: true, isGameTied })
    .where(eq(createGameRequests.id, createdGameReqId));

  if (winnerObject.isWinner) {
    const winnerHeadToHeadId =
      _matchingGames[winnerObject.winningIndex].headToHeadId;
    await drizzleDb.insert(winners).values({ winningGame: winnerHeadToHeadId });
    return {
      winningGame: _matchingGames[winnerObject.winningIndex],
      isTied: false,
    };
  } else {
    const createGameReqId = await drizzleDb
      .selectDistinct({ createGameReqId: createGameRequests.id })
      .from(createGameRequests)
      .innerJoin(
        headToHead,
        eq(headToHead.createGameRequestId, createGameRequests.id)
      )
      .where(eq(headToHead.id, headToHeadId));

    if (createGameReqId.length !== 1)
      throw getNotExactlyOneErrorStr("createGameRequest", createGameReqId);

    const gameReqId = createGameReqId[0].createGameReqId;

    const updateResult = await drizzleDb
      .update(createGameRequests)
      .set({ isGameTied: true })
      .where(eq(createGameRequests.id, gameReqId));

    return { isTied: true };
  }
}

function calculateWinner(
  _matchingGames: MatchingGamesArr,
  _winningOrder: WinningOrder
): { isWinner: true; winningIndex: number } | { isWinner: false } {
  let winnerIndex: number | undefined;

  // Define a comparator based on the winning order
  const isBetterScore =
    _winningOrder === "highestScoreWins"
      ? (current: number, extreme: number) => current > extreme
      : (current: number, extreme: number) => current < extreme;

  const extremeValueInital =
    _winningOrder === "highestScoreWins" ? -Infinity : Infinity;

  let extremeValue = extremeValueInital;

  _matchingGames.forEach((item, index) => {
    let score = item.score ?? extremeValueInital;

    if (isBetterScore(score, extremeValue)) {
      extremeValue = score;
      winnerIndex = index;
    }
  });

  if (winnerIndex === undefined) return { isWinner: false };

  return { isWinner: true, winningIndex: winnerIndex };
}

type WinningOrder = "highestScoreWins" | "fewestTurnsWins";

//! this DOES NOT get the gameID, which corresponods to the gameID on the contract
// * This gets the primary key from the matching table of that game.
// * For example: wordle id that has the that headToHeadRecordID
// TODO remove export
export async function getGamePKFromDB(
  _headToHeadId: number,
  _gameType: GameType
): Promise<number> {
  let game: typeof higherNumbers | typeof wordles;
  let pkColumn: typeof higherNumbers.id | typeof wordles.wordleId;
  let headToHeadColumn:
    | typeof higherNumbers.headToHeadId
    | typeof wordles.headToHeadId;

  switch (_gameType) {
    case "wordle":
      game = wordles;
      pkColumn = wordles.wordleId;
      headToHeadColumn = wordles.headToHeadId;
      break;
    case "higherNumber":
      game = higherNumbers;
      pkColumn = higherNumbers.id;
      headToHeadColumn = higherNumbers.headToHeadId;
      break;

    // case "minesweeper": gamem
    default:
      throw `getGamePKFromDB:${_gameType} not implemented yet`;
  }

  const pkArrQuery = drizzleDb
    .select({ id: pkColumn })
    .from(game)
    .where(eq(headToHeadColumn, _headToHeadId));

  const pkArr = await pkArrQuery;

  if (pkArr.length !== 1) throw getNotExactlyOneErrorStr("GamePK", pkArr);

  return pkArr[0].id;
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
