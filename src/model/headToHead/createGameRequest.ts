import { eq } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import {
  createGameRequests,
  createdGames,
} from "../../database/schema/headToHead";
import { Hash } from "../../types/headToHead";

async function getCreateGameRequest(_txHash: Hash) {
  const foundGame = await drizzleDb.query.createGameRequests.findFirst({
    where: eq(createdGames.hash, _txHash),
    columns: { id: true, gameIdentifier: true, creatorWallet: true },
  });
  if (foundGame) return foundGame;
}

async function addCreatedGameToCreateGameRequest(
  _txHash: Hash,
  _createdGameId: number
) {
  await drizzleDb
    .update(createGameRequests)
    .set({ createdGame: _createdGameId, isCreated: true });
}

export { getCreateGameRequest, addCreatedGameToCreateGameRequest };
