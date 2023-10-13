import {
  GameType,
  Hash,
  PlayerType,
  WalletAddress,
  isWalletAddress,
} from "../../types/headToHead";
import {
  createdGames,
  gameRequests,
  joinedGames,
} from "../../database/schema/headToHead";
import { drizzleDb } from "../../database/database";
import { and, eq } from "drizzle-orm";
import { encryptor } from "../../utils/Encryption";

async function getGameRequest_id_FromCreatedGame_GameId(
  _gameId: number
): Promise<number | undefined> {
  let result = await drizzleDb
    .select({ id: gameRequests.id })
    .from(gameRequests)
    .innerJoin(createdGames, eq(gameRequests.createdGame, createdGames.id))
    .where(eq(createdGames.gameId, _gameId));

  if (result) return result[0].id;
}

async function getWalletFromRequestsTable(
  gameId: number,
  playerType: PlayerType
): Promise<undefined | WalletAddress> {
  let matchingGame: typeof createdGames | typeof joinedGames;

  if (playerType === "creator") {
    matchingGame = createdGames;
  } else {
    matchingGame = joinedGames;
  }

  const result = await drizzleDb.query.gameRequests.findFirst({
    where: and(
      eq(matchingGame.gameId, gameId),
      eq(gameRequests.isJoined, true)
    ),
    with: { joinedGames: true, createdGames: true },
    columns: {
      joinerWallet: true,
      creatorWallet: true,
    },
  });

  let playerWallet = "";
  if (!result) return;
  if (playerType === "creator") playerWallet = result.creatorWallet;

  if (!result.joinerWallet) return;
  playerWallet = result.joinerWallet;

  if (isWalletAddress(playerWallet)) return playerWallet;
  return;
}

async function updatePlayerToReady(gameId: number, playerType: PlayerType) {
  let update;
  if (playerType === "creator") {
    update = drizzleDb
      .update(gameRequests)
      .set({ isCreatorReady: true })
      .where(eq(createdGames.gameId, gameId));
  } else {
    update = drizzleDb
      .update(gameRequests)
      .set({ isJoinerReady: true })
      .where(eq(joinedGames.gameId, gameId));
  }

  await update;
}

async function join_GameRequestAndGetIdentifier(
  _txHash: Hash,
  _joinerWallet: WalletAddress,
  gameRequest_id: number,
  gameJoined_id: number | undefined
) {
  const gameIdentifierString = `${_txHash}_${_joinerWallet}`;
  const game_identifier = encryptor
    .encrypt(Buffer.from(gameIdentifierString))
    .toString();

  await drizzleDb
    .update(gameRequests)
    .set({
      isJoined: true,
      joinHash: _txHash,
      joinerWallet: _joinerWallet,
      joinGameIdentifier: game_identifier,
      joinedGame: gameJoined_id,
    })
    .where(eq(gameRequests.id, gameRequest_id));

  return game_identifier;
}

// async function addJoinedGameToRequest(_joinHash: Hash, _id: number) {
//   await drizzleDb
//     .update(gameRequests)
//     .set({ joinedGame: _id, isJoined: true })
//     .where(eq(gameRequests.joinHash, _joinHash));
// }

async function getCreateGameRequestByCreationHash(_creationHash: Hash) {
  const foundGame = await drizzleDb.query.gameRequests.findFirst({
    where: eq(gameRequests.creationHash, _creationHash),
    columns: { id: true, createGameIdentifier: true, creatorWallet: true },
  });
  if (foundGame) return foundGame;
}

async function getGameRequestByJoinHash(_joinHash: Hash) {
  const foundGame = await drizzleDb.query.gameRequests.findFirst({
    where: eq(gameRequests.joinHash, _joinHash),
    columns: {
      id: true,
      joinGameIdentifier: true,
      createGameIdentifier: true,
      joinerWallet: true,
    },
  });
  if (foundGame) return foundGame;
}

async function addCreatedGameToRequest(_creationHash: Hash, _id: number) {
  await drizzleDb
    .update(gameRequests)
    .set({ createdGame: _id, isCreated: true })
    .where(eq(gameRequests.creationHash, _creationHash));
}

async function getCreatedGame_Id_By_gameId(
  _gameId: number
): Promise<number | undefined> {
  let result = await drizzleDb.query.createdGames.findFirst({
    where: eq(createdGames.gameId, _gameId),
    columns: {
      id: true,
    },
  });
  if (result !== undefined) return result.id;
}

async function getJoinedGame_Id_By_gameId(
  _gameId: number
): Promise<number | undefined> {
  let result = await drizzleDb.query.joinedGames.findFirst({
    where: eq(joinedGames.gameId, _gameId),
    columns: {
      id: true,
    },
  });
  if (result !== undefined) return result.id;
}

async function insertCreateGameRequestAndGetIdentifier(
  _gameType: GameType,
  _txHash: string,
  _creatorWallet: string,
  _createdGameId?: number
) {
  const gameIdentifierString = `${_txHash}_${_creatorWallet}`;
  const game_identifier = encryptor
    .encrypt(Buffer.from(gameIdentifierString))
    .toString();

  await drizzleDb.insert(gameRequests).values({
    gameType: _gameType,
    creationHash: _txHash,
    creatorWallet: _creatorWallet,
    isCreated: _createdGameId ? true : false,
    createdGame: _createdGameId,
    createGameIdentifier: game_identifier,
  });

  return game_identifier;
}

async function getCreatedGameWithHash(
  _txHash: Hash
): Promise<number | undefined> {
  const foundGame = await drizzleDb.query.createdGames.findFirst({
    where: eq(createdGames.hash, _txHash),
  });
  if (foundGame) return foundGame.id;
}

export {
  getWalletFromRequestsTable,
  updatePlayerToReady,
  getGameRequest_id_FromCreatedGame_GameId,
  join_GameRequestAndGetIdentifier,
  // addJoinedGameToRequest,
  getCreateGameRequestByCreationHash,
  getGameRequestByJoinHash,
  addCreatedGameToRequest,
  getCreatedGame_Id_By_gameId,
  getJoinedGame_Id_By_gameId,
  insertCreateGameRequestAndGetIdentifier,
  getCreatedGameWithHash,
};
