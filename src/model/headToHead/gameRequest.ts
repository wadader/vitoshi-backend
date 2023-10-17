import {
  GameType,
  Hash,
  PlayerType,
  WalletAddress,
  isWalletAddress,
  processedGame_IDs,
} from "../../types/headToHead";
import {
  createdGames,
  gameRequests,
  joinedGames,
} from "../../database/schema/headToHead";
import { drizzleDb } from "../../database/database";
import { and, eq } from "drizzle-orm";
import { encryptor } from "../../utils/Encryption";
import { headToHeadIo } from "../../app";
import { MySqlColumn } from "drizzle-orm/mysql-core";

async function getGameRequest_id_FromCreatedGame_GameId(
  _gameId: number
): Promise<number | undefined> {
  let result = await drizzleDb
    .select({ id: gameRequests.id })
    .from(gameRequests)
    .innerJoin(createdGames, eq(gameRequests.createdGame, createdGames.id))
    .where(eq(createdGames.gameId, _gameId));

  if (result) return result[0] && result[0].id;
}

async function getWalletFromRequestsTable(
  gameId: number,
  playerType: PlayerType
): Promise<undefined | WalletAddress> {
  let matchingGame:
    | typeof gameRequests.createdGame
    | typeof gameRequests.joinedGame;

  console.log(gameId, playerType);

  let matchingGame_ID: number | undefined;

  if (playerType === "creator") {
    matchingGame = gameRequests.createdGame;
    matchingGame_ID = await getCreatedGame_Id_By_gameId(gameId);
  } else {
    matchingGame = gameRequests.joinedGame;
    matchingGame_ID = await getJoinedGame_Id_By_gameId(gameId);
    console.log("matchingGame_ID:", matchingGame_ID);
  }

  if (matchingGame_ID === undefined) return;

  const result = await drizzleDb.query.gameRequests.findFirst({
    where: eq(matchingGame, matchingGame_ID),
    columns: {
      joinerWallet: true,
      creatorWallet: true,
    },
  });

  let playerWallet = "";
  if (!result) return;
  if (playerType === "creator") playerWallet = result.creatorWallet;
  else {
    if (!result.joinerWallet) return;
    playerWallet = result.joinerWallet;
  }

  if (isWalletAddress(playerWallet)) return playerWallet;
  return;
}

async function readyPlayer(ids: processedGame_IDs, _playerType: PlayerType) {
  const { createdGame_ID, joinedGame_ID } = ids;

  if (_playerType === "creator") {
    await drizzleDb
      .update(gameRequests)
      .set({ isCreatorReady: true })
      .where(eq(gameRequests.createdGame, createdGame_ID));
  } else {
    await drizzleDb
      .update(gameRequests)
      .set({ isJoinerReady: true })
      .where(eq(gameRequests.createdGame, joinedGame_ID));
  }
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

async function addJoinedGameToRequest(_joinHash: Hash, _id: number) {
  await drizzleDb
    .update(gameRequests)
    .set({ joinedGame: _id, isJoined: true })
    .where(eq(gameRequests.joinHash, _joinHash));
}

async function getCreatedAndJoined_ID_From_GameID(_gameId: number) {
  const createdGame_ID_Promise = getCreatedGame_Id_By_gameId(_gameId);
  const joinedGame_ID_Promise = getJoinedGame_Id_By_gameId(_gameId);

  const [createdGame_ID, joinedGame_ID] = await Promise.all([
    createdGame_ID_Promise,
    joinedGame_ID_Promise,
  ]);

  if (createdGame_ID === undefined || joinedGame_ID === undefined) return false;

  return { createdGame_ID, joinedGame_ID };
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

async function getGameReqById(_id: number) {
  return await drizzleDb.query.gameRequests.findFirst({
    where: eq(gameRequests.id, _id),
  });
}

async function getIsPlayerReady(
  ids: processedGame_IDs,
  playerType: PlayerType
): Promise<boolean> {
  let isPlayerReady: boolean | null | undefined;
  if (playerType === "creator") {
    const gameReq = await drizzleDb.query.gameRequests.findFirst({
      where: eq(gameRequests.createdGame, ids.createdGame_ID),
    });
    isPlayerReady = gameReq?.isCreatorReady;
  } else {
    const gameReq = await drizzleDb.query.gameRequests.findFirst({
      where: eq(gameRequests.joinedGame, ids.joinedGame_ID),
    });
    isPlayerReady = gameReq?.isJoinerReady;
  }
  if (isPlayerReady) return true;
  else return false;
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

async function areAllPlayersReady(ids: processedGame_IDs): Promise<boolean> {
  // const createdGame_ID_Promise = getCreatedGame_Id_By_gameId(_gameId);
  // const joinedGame_ID_Promise = getJoinedGame_Id_By_gameId(_gameId);

  // const [createdGame_ID, joinedGame_ID] = await Promise.all([
  //   createdGame_ID_Promise,
  //   joinedGame_ID_Promise,
  // ]);

  // if (createdGame_ID === undefined || joinedGame_ID === undefined) return false;

  const { createdGame_ID, joinedGame_ID } = ids;

  const isCreatorReady_Promise = drizzleDb
    .selectDistinct({ isCreatorReady: gameRequests.isCreatorReady })
    .from(gameRequests)
    .where(eq(gameRequests.createdGame, createdGame_ID));

  const isJoinerReady_Promise = drizzleDb
    .selectDistinct({ isJoinerReady: gameRequests.isJoinerReady })
    .from(gameRequests)
    .where(eq(gameRequests.joinedGame, joinedGame_ID));

  const [isCreatorReadyArr, isJoinerReadyArr] = await Promise.all([
    isCreatorReady_Promise,
    isJoinerReady_Promise,
  ]);

  const isCreatorReady =
    isCreatorReadyArr[0] && isCreatorReadyArr[0].isCreatorReady;
  const isJoinerReady =
    isJoinerReadyArr[0] && isJoinerReadyArr[0].isJoinerReady;

  if (isCreatorReady && isJoinerReady) return true;
  return false;
}

async function getGameIdentifiers(ids: processedGame_IDs): Promise<
  | {
      createGameIdentifier: string;
      joinGameIdentifier: string | null;
    }
  | false
> {
  const { createdGame_ID, joinedGame_ID } = ids;

  const createGameIdentifierPromise = drizzleDb
    .selectDistinct({ createGameIdentifier: gameRequests.createGameIdentifier })
    .from(gameRequests)
    .where(eq(gameRequests.createdGame, createdGame_ID));

  const joinGameIdentifierPromise = drizzleDb
    .selectDistinct({ joinGameIdentifier: gameRequests.joinGameIdentifier })
    .from(gameRequests)
    .where(eq(gameRequests.joinedGame, joinedGame_ID));

  const [createGameIdentifierArr, joinGameIdentifierArr] = await Promise.all([
    createGameIdentifierPromise,
    joinGameIdentifierPromise,
  ]);

  const createGameIdentifier =
    createGameIdentifierArr[0] &&
    createGameIdentifierArr[0].createGameIdentifier;
  const joinGameIdentifier =
    joinGameIdentifierArr[0] && joinGameIdentifierArr[0].joinGameIdentifier;

  if (createGameIdentifier && joinGameIdentifier)
    return {
      createGameIdentifier,
      joinGameIdentifier,
    };

  return false;
}

export {
  getWalletFromRequestsTable,
  readyPlayer,
  getGameRequest_id_FromCreatedGame_GameId,
  join_GameRequestAndGetIdentifier,
  getCreateGameRequestByCreationHash,
  getGameRequestByJoinHash,
  addCreatedGameToRequest,
  addJoinedGameToRequest,
  getCreatedGame_Id_By_gameId,
  getJoinedGame_Id_By_gameId,
  getGameReqById,
  getIsPlayerReady,
  insertCreateGameRequestAndGetIdentifier,
  getCreatedGameWithHash,
  areAllPlayersReady,
  getCreatedAndJoined_ID_From_GameID,
  getGameIdentifiers,
};
