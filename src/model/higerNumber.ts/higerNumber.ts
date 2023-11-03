import { and, eq, exists, inArray, or } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import {
  createGameRequests,
  createdGames,
  headToHeadRecords,
  higherNumbers,
  joinGameRequests,
  joinedGames,
  players,
  winners,
} from "../../drizzle/schema/schema";
import {
  GameType,
  PlayerType,
  Tx,
  WalletAddress,
} from "../../types/headToHead";
import { MySqlTransaction, alias } from "drizzle-orm/mysql-core";
import {
  MySql2PreparedQueryHKT,
  MySql2QueryResultHKT,
} from "drizzle-orm/mysql2";

class HigherNumber {
  insertHeadToHeadInTx = async (
    _headToHeadId: number,
    _playerId: number,
    tx: Tx
  ) => {
    try {
      await tx.insert(higherNumbers).values({
        playerId: _playerId,
        headToHeadRecordId: _headToHeadId,
      });
    } catch (e) {
      console.error("HigherNumber-insertHeadToHead-error:", e);
      throw e;
    }
  };

  getHigherNumberId = async (_headToHeadId: number) => {
    const idArr = await drizzleDb
      .select({ id: higherNumbers.id })
      .from(higherNumbers)
      .where(eq(higherNumbers.headToHeadRecordId, _headToHeadId));

    if (idArr.length !== 1)
      throw getNotExactlyOneErrorStr("headToHeadId", idArr);

    return idArr[0].id;
  };

  play = async (_higherNumberId: number, _submittedNumber: number) => {
    await drizzleDb
      .update(higherNumbers)
      .set({ submittedNumber: _submittedNumber })
      .where(eq(higherNumbers.id, _higherNumberId));
  };

  hasAlreadyPlayed = async (_higherNumberID: number) => {
    const submittedNumberArr = await drizzleDb
      .select({ submittedNumber: higherNumbers.submittedNumber })
      .from(higherNumbers)
      .where(eq(higherNumbers.id, _higherNumberID));

    if (submittedNumberArr.length !== 1)
      throw getNotExactlyOneErrorStr("submittedNumber", submittedNumberArr);

    return submittedNumberArr[0].submittedNumber !== null;
  };

  getAllGamesInHeadToHead = async (_higherNumberID: number) => {
    // TODO you might be able to replace the separate database calls with one query; if the subquery I tried at the oither place worked. Can implement here.

    const gameIdArr = await drizzleDb
      .select({
        join_GameId: joinedGames.gameId,
        create_GameId: createdGames.gameId,
      })
      .from(higherNumbers)
      .innerJoin(
        headToHeadRecords,
        eq(headToHeadRecords.id, higherNumbers.headToHeadRecordId)
      )
      .leftJoin(
        createGameRequests,
        eq(createGameRequests.id, headToHeadRecords.createGameRequestId)
      )
      .leftJoin(
        createdGames,
        eq(createdGames.id, createGameRequests.createdGame)
      )
      .leftJoin(
        joinGameRequests,
        eq(joinGameRequests.id, headToHeadRecords.joinGameRequestId)
      )
      .leftJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
      .where(eq(higherNumbers.id, _higherNumberID));

    // console.log("gameIdArr", gameIdArr);

    if (gameIdArr.length !== 1) return;

    const gameId = gameIdArr[0].create_GameId ?? gameIdArr[0].join_GameId;

    if (gameId === null) return;

    const matchingGames = await drizzleDb
      .select({
        score: higherNumbers.submittedNumber,
        headToHeadId: headToHeadRecords.id,
        numberOfPlayers: createGameRequests.numberOfPlayers,
        isCreator: headToHeadRecords.isCreator,
        isJoiner: headToHeadRecords.isJoiner,
      })
      .from(higherNumbers)
      .innerJoin(
        headToHeadRecords,
        eq(headToHeadRecords.id, higherNumbers.headToHeadRecordId)
      )
      .leftJoin(
        createGameRequests,
        eq(createGameRequests.id, headToHeadRecords.createGameRequestId)
      )
      .leftJoin(
        createdGames,
        eq(createdGames.id, createGameRequests.createdGame)
      )
      .leftJoin(
        joinGameRequests,
        eq(joinGameRequests.id, headToHeadRecords.joinGameRequestId)
      )
      .leftJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
      .where(
        or(eq(createdGames.gameId, gameId), eq(joinedGames.gameId, gameId))
      );

    // const numberOfPlayersObj = submittedNumbersArr.find(
    //   (item) => item.numberOfPlayers !== null
    // );

    // const numberOfPlayers = numberOfPlayersObj?.numberOfPlayers;

    // if (numberOfPlayers === null || numberOfPlayers === undefined)
    //   throw "invalid game";

    // const haveAllPlayersPlayed =
    //   numberOfPlayers === submittedNumbersArr.length &&
    //   submittedNumbersArr.every((record) => record.score !== null);

    return matchingGames;
    // haveAllPlayersPlayed,
    // gameId,
  };

  isMatchingPlayer = async (
    _higherNumberId: number,
    _walletAddress: string
  ) => {
    const playerArr = await drizzleDb
      .select({ playerWallet: players.userAddress })
      .from(higherNumbers)
      .innerJoin(players, eq(players.playerId, higherNumbers.playerId))
      .where(eq(higherNumbers.id, _higherNumberId));

    if (playerArr.length !== 1)
      throw getNotExactlyOneErrorStr("player", playerArr);

    return playerArr[0].playerWallet === _walletAddress;
  };

  declareWinner = async (
    _submittedNumbers: SubmittedNumbersArr
  ): Promise<SubmittedNumbersArr[number]> => {
    const winningIndex = this.calculateWinningIndex(_submittedNumbers);

    const winnerHeadToHeadId = _submittedNumbers[winningIndex].headToHeadId;

    const testQPart1 = drizzleDb
      .select({
        createGameReqId: headToHeadRecords.createGameRequestId,
        joinGameCreateGameReqId: joinGameRequests.createGameRequestId,
      })
      .from(headToHeadRecords)
      .leftJoin(
        createGameRequests,
        eq(createGameRequests.id, headToHeadRecords.createGameRequestId)
      )
      .leftJoin(
        joinGameRequests,
        eq(joinGameRequests.id, headToHeadRecords.joinGameRequestId)
      )
      .where(eq(headToHeadRecords.id, winnerHeadToHeadId))
      .as("sq");

    const qp2 = drizzleDb
      .update(createGameRequests)
      .set({ isGameCompleted: true })
      .where(
        or(
          eq(createGameRequests.id, testQPart1.createGameReqId),
          eq(createGameRequests.id, testQPart1.joinGameCreateGameReqId)
        )
      );

    console.log("qp2.toSQL:", qp2.toSQL());

    const createdGameRequestIdArr = await drizzleDb
      .select({
        createGameReqId: headToHeadRecords.createGameRequestId,
        joinGameCreateGameReqId: joinGameRequests.createGameRequestId,
      })
      .from(headToHeadRecords)
      .leftJoin(
        createGameRequests,
        eq(createGameRequests.id, headToHeadRecords.createGameRequestId)
      )
      .leftJoin(
        joinGameRequests,
        eq(joinGameRequests.id, headToHeadRecords.joinGameRequestId)
      )
      .where(eq(headToHeadRecords.id, winnerHeadToHeadId));

    const createdGameReqId =
      createdGameRequestIdArr[0].createGameReqId ??
      createdGameRequestIdArr[0].joinGameCreateGameReqId;

    if (createdGameReqId == null) throw "invalid winner";

    await drizzleDb
      .update(createGameRequests)
      .set({ isGameCompleted: true })
      .where(eq(createGameRequests.id, createdGameReqId));

    await drizzleDb.insert(winners).values({ winningGame: winnerHeadToHeadId });

    return _submittedNumbers[winningIndex];
  };

  private calculateWinningIndex(
    _submittedNumbers: SubmittedNumbersArr
  ): number {
    let winnerIndex: number | undefined;
    let highestValue = -Infinity;

    _submittedNumbers.forEach((item, index) => {
      if (item.submittedNumber === null)
        throw `not all players have played-headToHeadId:${item.headToHeadId}`;

      if (item.submittedNumber > highestValue) {
        highestValue = item.submittedNumber;
        winnerIndex = index;
      }
    });

    if (winnerIndex === undefined) throw "winner not found";

    return winnerIndex;
  }
}
const higherNumber = new HigherNumber();

export { higherNumber };

export function getNotExactlyOneErrorStr(_entity: string, _arr: unknown[]) {
  return `${_entity} does not exist for id or duplicated-Number Of Items:${_arr.length}`;
}

type SubmittedNumbersArr = {
  submittedNumber: number | null;
  headToHeadId: number;
  isCreator: boolean;
  isJoiner: boolean;
}[];
