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
import { WalletAddress } from "../../types/headToHead";
import { alias } from "drizzle-orm/mysql-core";

class HigherNumber {
  insertHeadToHeadAndReturnId = async (
    _headToHeadId: number
  ): Promise<number> => {
    try {
      const headToHead = await drizzleDb
        .select()
        .from(headToHeadRecords)
        .where(eq(headToHeadRecords.id, _headToHeadId));

      if (headToHead.length !== 1) throw "headToHeadRecord doesn't exist";

      let record = headToHead[0];

      const {
        isCreator,
        isHeadToHead,
        createGameRequestId,
        joinGameRequestId,
      } = record;

      if (!isHeadToHead) throw "is not a head to head game";

      if (isCreator) {
        if (createGameRequestId === null)
          throw "isCreator but createRequest id not defined";

        const sq = drizzleDb
          .select({ walletAddress: createGameRequests.creatorWallet })
          .from(createGameRequests)
          .where(eq(createGameRequests.id, createGameRequestId));

        const playerArrQuery = drizzleDb
          .select({ playerId: players.playerId })
          .from(players)
          .where(eq(players.userAddress, sq));

        const playerArr = await playerArrQuery;

        if (playerArr.length !== 1) throw "player does not exist";

        const playerId = playerArr[0].playerId;

        await drizzleDb.insert(higherNumbers).values({
          playerId,
          headToHeadRecordId: _headToHeadId,
        });
      } else {
        if (joinGameRequestId === null)
          throw "isJoiner but joinRequest id not defined";

        const sq = drizzleDb
          .select({ walletAddress: joinGameRequests.joinerWallet })
          .from(joinGameRequests)
          .where(eq(joinGameRequests.id, joinGameRequestId));

        const playerArr = await drizzleDb
          .select({ playerId: players.playerId })
          .from(players)
          .where(eq(players.userAddress, sq));

        if (playerArr.length !== 1) throw "player does not exist";

        const playerId = playerArr[0].playerId;

        await drizzleDb.insert(higherNumbers).values({
          playerId,
          headToHeadRecordId: _headToHeadId,
        });
      }

      const createdHigherNumberIdArr = await drizzleDb
        .select({ id: higherNumbers.id })
        .from(higherNumbers)
        .where(eq(higherNumbers.headToHeadRecordId, _headToHeadId));

      if (createdHigherNumberIdArr.length !== 1)
        "higherNumber not inserted correctly";

      return createdHigherNumberIdArr[0].id;
    } catch (e) {
      console.error("createHigherNumber_HeadToHead-error:", e);
      throw e;
    }
  };

  play = async (_higherNumberID: number, _submittedNumber: number) => {
    await drizzleDb
      .update(higherNumbers)
      .set({ submittedNumber: _submittedNumber })
      .where(eq(higherNumbers.id, _higherNumberID));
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

  getSubmittedNumbersForSameGame = async (_higherNumberID: number) => {
    const gameIdArr = await drizzleDb
      .select({
        joinGameId: joinedGames.gameId,
        createdGameId: createdGames.gameId,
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

    console.log("gameIdArr", gameIdArr);

    if (gameIdArr.length !== 1) return;

    const gameId = gameIdArr[0].createdGameId ?? gameIdArr[0].joinGameId;

    if (gameId === null) return;

    const submittedNumbersArr = await drizzleDb
      .select({
        submittedNumber: higherNumbers.submittedNumber,
        headToHeadId: headToHeadRecords.id,
        numberOfPlayers: createGameRequests.numberOfPlayers,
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

    console.log("submittedNumbersArr:", submittedNumbersArr);

    const numberOfPlayersObj = submittedNumbersArr.find(
      (item) => item.numberOfPlayers !== null
    );

    const numberOfPlayers = numberOfPlayersObj?.numberOfPlayers;

    if (numberOfPlayers === null || numberOfPlayers === undefined)
      throw "invalid game";

    const haveAllPlayersPlayed =
      numberOfPlayers === submittedNumbersArr.length &&
      submittedNumbersArr.every((record) => record.submittedNumber !== null);

    return {
      submittedNumbersArr,
      haveAllPlayersPlayed,
    };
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

  declareWinner = async (_submittedNumbers: SubmittedNumbersArr) => {
    const winnerHeadToHeadId = this.calculateWinner(_submittedNumbers);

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

    await drizzleDb.update(createGameRequests).set({ isGameCompleted: true });
    await drizzleDb.insert(winners).values({ winningGame: winnerHeadToHeadId });

    return winnerHeadToHeadId;
  };

  private calculateWinner(_submittedNumbers: SubmittedNumbersArr): number {
    let IdOfHighest: number | undefined = undefined;
    let highestValue = -Infinity;

    _submittedNumbers.forEach((item, index) => {
      if (item.submittedNumber === null)
        throw `not all players have played-headToHeadId:${item.headToHeadId}`;
      if (item.submittedNumber > highestValue) {
        highestValue = item.submittedNumber;
        IdOfHighest = item.headToHeadId;
      }
    });

    if (IdOfHighest === undefined) throw "winner not found";

    return IdOfHighest;
  }
}
const higherNumber = new HigherNumber();

export { higherNumber };

function getNotExactlyOneErrorStr(_entity: string, _arr: unknown[]) {
  return `${_entity} does not exist for id or duplicated-Number Of Items:${_arr.length}`;
}

type SubmittedNumbersArr = {
  submittedNumber: number | null;
  headToHeadId: number;
}[];
