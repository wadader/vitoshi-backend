import {
  DatabaseRowWithID,
  DbRow,
  GameType,
  Hash,
  PlayerType,
  WalletAddress,
  isWalletAddress,
  processedGame_IDs,
} from "../../types/headToHead";
import { drizzleDb } from "../../database/database";
import { and, eq, inArray, or } from "drizzle-orm";

import {
  createdGames,
  createGameRequests,
  joinGameRequests,
  gameTypes,
  joinedGames,
} from "../../drizzle/schema/schema";
import { encryptor } from "../init";

async function getWalletFromRequestsTable(
  _gameId: number,
  _playerType: PlayerType,
  _playerNumber: number
): Promise<undefined | WalletAddress> {
  if (_playerType === "creator") {
    const gameArr = await drizzleDb
      .select()
      .from(createGameRequests)
      .innerJoin(
        createdGames,
        eq(createGameRequests.createdGame, createdGames.id)
      )
      .where(eq(createdGames.gameId, _gameId));

    if (gameArr.length !== 1) return;

    const creatorWallet = gameArr[0].create_game_requests.creatorWallet;
    if (isWalletAddress(creatorWallet)) return creatorWallet;
    else throw `wallet saved is not wallet type:${creatorWallet}`;
  } else {
    const gameArr = await drizzleDb
      .select()
      .from(joinGameRequests)
      .innerJoin(joinedGames, eq(joinGameRequests.joinedGame, joinedGames.id))
      .where(
        and(
          eq(joinedGames.gameId, _gameId),
          eq(joinedGames.playerNumber, _playerNumber)
        )
      );

    if (gameArr.length !== 1) return;

    const joinerWallet = gameArr[0].join_game_requests.joinerWallet;
    if (!joinerWallet) return;
    if (isWalletAddress(joinerWallet)) return joinerWallet;
    else throw `wallet saved is not wallet type:${joinerWallet}`;
  }
}

async function readyPlayer(ids: processedGame_IDs, _playerType: PlayerType) {
  const { createdGame_ID, joinedGame_ID } = ids;

  if (_playerType === "creator") {
    await drizzleDb
      .update(createGameRequests)
      .set({ isCreatorReady: true })
      .where(eq(createGameRequests.createdGame, createdGame_ID));
  } else {
    await drizzleDb
      .update(joinGameRequests)
      .set({ isJoinerReady: true })
      .where(eq(joinGameRequests.joinedGame, joinedGame_ID));
  }
}

async function getJoinGameIdentifierFromJoinHash(_joinHash: Hash) {
  const joinGameIdentifierArr = await drizzleDb
    .select({ joinGameIdentifer: joinGameRequests.joinGameIdentifier })
    .from(joinGameRequests)
    .where(eq(joinGameRequests.joinHash, _joinHash));
  if (
    joinGameIdentifierArr.length !== 1 ||
    joinGameIdentifierArr[0].joinGameIdentifer === null
  )
    return;
  return joinGameIdentifierArr[0].joinGameIdentifer;
}

async function insert_JoinGameRequestAndGetIdentifier(
  _txHash: Hash,
  _joinerWallet: WalletAddress,
  gameJoined_id: number | undefined,
  _createdGameReq_ID: number,
  _playerNumber: number
) {
  const gameIdentifierString = `${_txHash}_${_joinerWallet}`;
  const game_identifier = encryptor
    .encrypt(Buffer.from(gameIdentifierString))
    .toString();

  await drizzleDb.insert(joinGameRequests).values({
    isJoined: true,
    joinHash: _txHash,
    joinerWallet: _joinerWallet,
    joinGameIdentifier: game_identifier,
    joinedGame: gameJoined_id,
    playerNumber: _playerNumber,
    createGameRequestId: _createdGameReq_ID,
  });

  return game_identifier;
}

async function getCreateGameRequestByCreationHash(_creationHash: Hash) {
  const foundGame = await drizzleDb.query.createGameRequests.findFirst({
    where: eq(createGameRequests.creationHash, _creationHash),
    columns: { id: true, createGameIdentifier: true, creatorWallet: true },
  });
  if (foundGame) return foundGame;
}

async function getCreateGameRequest__ID_By_GameId(_gameID: number) {
  const x = await drizzleDb
    .select()
    .from(createGameRequests)
    .innerJoin(
      createdGames,
      eq(createdGames.id, createGameRequests.createdGame)
    )
    .where(eq(createdGames.gameId, _gameID));

  if (x.length !== 1) return;

  return x[0].create_game_requests.id;
}

async function addCreatedGameToRequest(
  _creationHash: Hash,
  createdGame_ID: number
) {
  await drizzleDb
    .update(createGameRequests)
    .set({ createdGame: createdGame_ID, isCreated: true })
    .where(eq(createGameRequests.creationHash, _creationHash));
}

// async function addJoinedGameToRequest(_joinHash: Hash, joinedGame_ID: number) {
//   await drizzleDb
//     .update(joinGameRequests)
//     .set({ joinedGame: joinedGame_ID, isJoined: true })
//     .where(eq(joinGameRequests.joinHash, _joinHash));
// }

async function getCreatedAndJoined_ID_From_GameID(
  _gameId: number,
  _joinPlayerNumber: number
) {
  const createdGame_ID_Promise = getCreatedGame_Id_By_gameId(_gameId);
  const joinedGame_ID_Promise = getJoinedGame_Id_By_gameId(
    _gameId,
    _joinPlayerNumber
  );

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
  const result = await drizzleDb.query.createdGames.findFirst({
    where: eq(createdGames.gameId, _gameId),
    columns: {
      id: true,
    },
  });
  if (result !== undefined) return result.id;
}

async function getJoinedGame_Id_By_gameId(
  _gameId: number,
  _joinPlayerNumber: number
): Promise<number | undefined> {
  const result = await drizzleDb.query.joinedGames.findFirst({
    where: and(
      eq(joinedGames.gameId, _gameId),
      eq(joinedGames.playerNumber, _joinPlayerNumber)
    ),
    columns: {
      id: true,
    },
  });
  if (result !== undefined) return result.id;
}

async function getJoinGameReqBy_JoinGameIdentifer(_joinGameIdentifier: string) {
  const result = await drizzleDb
    .select()
    .from(joinGameRequests)
    .where(eq(joinGameRequests.joinGameIdentifier, _joinGameIdentifier));

  if (result.length !== 1) return;
  return result[0];
}

async function getAllGameReqBy_JoinGameIdentifer(_joinGameIdentifier: string) {
  try {
    type CreateGameRequest = typeof createGameRequests.$inferSelect;
    type JoinGameRequest = typeof joinGameRequests.$inferSelect;

    const getCreateGameReqIdQuery = drizzleDb
      .select({ createGameRequestId: joinGameRequests.createGameRequestId })
      .from(joinGameRequests)
      .where(eq(joinGameRequests.joinGameIdentifier, _joinGameIdentifier));

    const joinGameReqArr = await drizzleDb
      .select()
      .from(joinGameRequests)
      .innerJoin(
        createGameRequests,
        eq(createGameRequests.id, joinGameRequests.createGameRequestId)
      )
      .where(
        inArray(joinGameRequests.createGameRequestId, getCreateGameReqIdQuery)
      );

    if (!joinGameReqArr.length) return;

    const oneKey = "create_game_requests";
    const manyKey = "join_game_requests";
    const result = convertTo_OneToManyObject<
      CreateGameRequest,
      JoinGameRequest,
      CreateGameReqKey,
      joinGameReqKey
    >(joinGameReqArr, oneKey, manyKey);

    return result[joinGameReqArr[0].create_game_requests.id];
  } catch (e) {
    // if join_game_request has not been created, this will error out as joinGameIdentifier is not defined. In those rare/erroneous cases, better to return undefined
    console.error("getAllGameReqBy_JoinGameIdentifer-error:", e);
    return undefined;
  }
}

async function getCreateGameReqBy_GameId(_gameID: number) {
  type CreateGameRequest = typeof createGameRequests.$inferSelect;
  type JoinGameRequest = typeof joinGameRequests.$inferSelect;

  const rows = await drizzleDb
    .select()
    .from(createGameRequests)
    .innerJoin(
      createdGames,
      eq(createdGames.id, createGameRequests.createdGame)
    )
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.createGameRequestId, createGameRequests.id)
    )
    .where(eq(createdGames.gameId, _gameID));

  if (!rows.length) return;

  const oneKey = "create_game_requests";
  const manyKey = "join_game_requests";
  const result = convertTo_OneToManyObject<
    CreateGameRequest,
    JoinGameRequest,
    CreateGameReqKey,
    joinGameReqKey
  >(rows, oneKey, manyKey);

  return result[rows[0].create_game_requests.id];
}

async function getGameReqByCreateGameReqId(_createGameRequest_ID: number) {
  type CreateGameRequest = typeof createGameRequests.$inferSelect;
  type JoinGameRequest = typeof joinGameRequests.$inferSelect;

  const rows = await drizzleDb
    .select()
    .from(createGameRequests)
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.createGameRequestId, createGameRequests.id)
    )
    .where(eq(createGameRequests.id, _createGameRequest_ID));

  if (!rows.length) return;

  const oneKey = "create_game_requests";
  const manyKey = "join_game_requests";
  const result = convertTo_OneToManyObject<
    CreateGameRequest,
    JoinGameRequest,
    CreateGameReqKey,
    joinGameReqKey
  >(rows, oneKey, manyKey);

  return result[_createGameRequest_ID];
}

async function getIsPlayerReady(
  ids: processedGame_IDs,
  playerType: PlayerType
): Promise<boolean> {
  let isPlayerReady: boolean | null | undefined;
  if (playerType === "creator") {
    const gameReq = await drizzleDb.query.createGameRequests.findFirst({
      where: eq(createGameRequests.createdGame, ids.createdGame_ID),
    });
    isPlayerReady = gameReq?.isCreatorReady;
  } else {
    const gameReq = await drizzleDb.query.joinGameRequests.findFirst({
      where: eq(joinGameRequests.joinedGame, ids.joinedGame_ID),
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
  _numberOfPlayers: number,
  _createdGameId?: number
): Promise<string> {
  const gameIdentifierString = `${_txHash}_${_creatorWallet}`;
  const game_identifier = encryptor
    .encrypt(Buffer.from(gameIdentifierString))
    .toString();

  const gameType = await drizzleDb.query.gameTypes.findFirst({
    where: eq(gameTypes.name, _gameType),
    columns: { id: true },
  });

  if (gameType === undefined) throw "invalid game type";

  await drizzleDb.insert(createGameRequests).values({
    gameTypeId: gameType.id,
    numberOfPlayers: _numberOfPlayers,
    creationHash: _txHash,
    creatorWallet: _creatorWallet,
    isCreated: _createdGameId !== undefined ? true : false,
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
  const { createdGame_ID } = ids;

  const isCreatorReady_Promise = drizzleDb
    .selectDistinct({ isCreatorReady: createGameRequests.isCreatorReady })
    .from(createGameRequests)
    .where(eq(createGameRequests.createdGame, createdGame_ID));

  const areAllJoinerReady_Promise = drizzleDb
    .select({ isJoinerReady: joinGameRequests.isJoinerReady })
    .from(joinGameRequests)
    .where(eq(joinGameRequests.createGameRequestId, createdGame_ID));

  const [isCreatorReadyArr, areAllJoinersReadyArr] = await Promise.all([
    isCreatorReady_Promise,
    areAllJoinerReady_Promise,
  ]);

  const isCreatorReady =
    isCreatorReadyArr[0] && isCreatorReadyArr[0].isCreatorReady;
  const areAllJoinerReady = areAllJoinersReadyArr.every(
    (joiner) => joiner.isJoinerReady
  );
  if (isCreatorReady && areAllJoinerReady) return true;
  return false;
}

async function getGameIdentifiers(
  ids: processedGame_IDs
): Promise<GameIdentifiers | false> {
  const { createdGame_ID, joinedGame_ID } = ids;

  const createGameIdentifierPromise = drizzleDb
    .selectDistinct({
      createGameIdentifier: createGameRequests.createGameIdentifier,
    })
    .from(createGameRequests)
    .where(eq(createGameRequests.createdGame, createdGame_ID));

  const joinGameIdentifierPromise = drizzleDb
    .selectDistinct({ joinGameIdentifier: joinGameRequests.joinGameIdentifier })
    .from(joinGameRequests)
    .where(eq(joinGameRequests.joinedGame, joinedGame_ID));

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

async function getCanStartBy_GameID(_gameID: number) {
  const rows = await drizzleDb
    .select({ canStartGame: createGameRequests.canStartGame })
    .from(createGameRequests)
    .innerJoin(createdGames, eq(createdGames.id, createGameRequests.id))
    .where(eq(createdGames.gameId, _gameID));

  if (rows.length !== 1) return;

  return rows[0].canStartGame;
}

async function setGameToCanStart(_gameReq_ID: number) {
  await drizzleDb
    .update(createGameRequests)
    .set({ canStartGame: true })
    .where(eq(createGameRequests.id, _gameReq_ID));
}

async function setGameToStopStart(_gameReq_ID: number) {
  await drizzleDb
    .update(createGameRequests)
    .set({ canStartGame: false })
    .where(eq(createGameRequests.id, _gameReq_ID));
}

export {
  getWalletFromRequestsTable,
  readyPlayer,
  getCreateGameRequest__ID_By_GameId,
  insert_JoinGameRequestAndGetIdentifier,
  getCreateGameRequestByCreationHash,
  addCreatedGameToRequest,
  getCreatedGame_Id_By_gameId,
  getJoinedGame_Id_By_gameId,
  getGameReqByCreateGameReqId as getGameReqById,
  getIsPlayerReady,
  insertCreateGameRequestAndGetIdentifier,
  getCreatedGameWithHash,
  areAllPlayersReady,
  getCreatedAndJoined_ID_From_GameID as getCreatedAndJoined_ID_By_GameID,
  getGameIdentifiers,
  setGameToCanStart,
  setGameToStopStart,
  getCanStartBy_GameID,
  getCreateGameReqBy_GameId as getGameReqBy_GameId,
  getAllGameReqBy_JoinGameIdentifer,
  getJoinGameReqBy_JoinGameIdentifer,
  getJoinGameIdentifierFromJoinHash
};

interface GameIdentifiers {
  createGameIdentifier: string;
  joinGameIdentifier: string | null;
}

function convertTo_OneToManyObject<
  One extends DatabaseRowWithID,
  Many extends DatabaseRowWithID,
  OneKey extends string,
  ManyKey extends string
>(rows: DbRow<One, Many, OneKey, ManyKey>[], oneKey: OneKey, manyKey: ManyKey) {
  return rows.reduce<
    Record<number, { [key in OneKey]: One } & { [key in ManyKey]: Many[] }>
  >((acc, row) => {
    const one = row[oneKey];
    const many = row[manyKey];

    if (!acc[one.id]) {
      acc[one.id] = {
        [oneKey]: one,
        [manyKey]: [] as Many[],
      } as { [key in OneKey]: One } & { [key in ManyKey]: Many[] };
    }

    if (many) {
      (acc[one.id][manyKey] as Many[]).push(many);
    }

    return acc;
  }, {});
}

type CreateGameReqKey = "create_game_requests";
type joinGameReqKey = "join_game_requests";
