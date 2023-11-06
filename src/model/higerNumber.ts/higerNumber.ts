import { eq, or } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import {
  createGameRequests,
  headToHead,
  higherNumbers,
  joinGameRequests,
  players,
  winners,
} from "../../drizzle/schema/schema";
import { Tx } from "../../types/headToHead";

class HigherNumber {
  insertHeadToHeadInTx = async (
    _headToHeadId: number,
    _playerId: number,
    tx: Tx
  ) => {
    try {
      await tx.insert(higherNumbers).values({
        playerId: _playerId,
        headToHeadId: _headToHeadId,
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
      .where(eq(higherNumbers.headToHeadId, _headToHeadId));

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
      .where(eq(headToHead.id, winnerHeadToHeadId))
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
      .where(eq(headToHead.id, winnerHeadToHeadId));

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
