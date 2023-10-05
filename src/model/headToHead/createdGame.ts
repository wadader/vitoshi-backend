import { eq } from "drizzle-orm";
import { drizzleDb } from "../../database/database";
import { createdGames } from "../../database/schema/headToHead";
import { Hash } from "../../types/headToHead";

async function getCreatedGameWithHash(
  _txHash: Hash
): Promise<number | undefined> {
  const foundGame = await drizzleDb.query.createdGames.findFirst({
    where: eq(createdGames.hash, _txHash),
  });
  if (foundGame) return foundGame.id;
}

export { getCreatedGameWithHash };
