import {
  CreateGameRequest,
  CreatedInTxDetails,
  DatabaseRowWithID,
  DbRow,
  OpenGames,
  GameType,
  Hash,
  JoinGameRequest,
  PlayerType,
  Tx,
  ValidatedQueryParams as GetGamesAwaitingJoinerQueryParams,
  WalletAddress,
  isGameType,
  isWalletAddress,
  twoPlayerGame_IDs,
} from "../../types/headToHead";
import { drizzleDb } from "../../database/database";
import { and, desc, eq, inArray, isNull, like, not, or } from "drizzle-orm";

import {
  createdGames,
  createGameRequests,
  joinGameRequests,
  gameTypes,
  joinedGames,
  headToHead,
} from "../../drizzle/schema/schema";
import { encryptor, wordle } from "../init";
import { higherNumber } from "../higerNumber.ts/higerNumber";

async function getWalletFromRequestsTable(
  _gameId: number,
  _playerType: PlayerType,
  _playerNumber: number | undefined
): Promise<undefined | WalletAddress> {
  if (_playerType === "creator") {
    const gameArr = await drizzleDb
      .select({ creatorWallet: createGameRequests.creatorWallet })
      .from(createGameRequests)
      .innerJoin(
        createdGames,
        eq(createGameRequests.createdGame, createdGames.id)
      )
      .where(eq(createdGames.gameId, _gameId));

    if (gameArr.length !== 1) return;

    const creatorWallet = gameArr[0].creatorWallet;
    if (isWalletAddress(creatorWallet)) return creatorWallet;
    else throw `wallet saved is not wallet type:${creatorWallet}`;
  } else {
    if (_playerNumber === undefined)
      throw "getting wallet for joiner, but no join number specified";

    const gameArr = await drizzleDb
      .select({ joinerWallet: joinGameRequests.joinerWallet })
      .from(joinGameRequests)
      .innerJoin(joinedGames, eq(joinGameRequests.joinedGame, joinedGames.id))
      .where(
        and(
          eq(joinedGames.gameId, _gameId),
          eq(joinedGames.playerNumber, _playerNumber)
        )
      );

    if (gameArr.length !== 1) return;

    const joinerWallet = gameArr[0].joinerWallet;
    if (!joinerWallet) return;
    if (isWalletAddress(joinerWallet)) return joinerWallet;
    else throw `wallet saved is not wallet type:${joinerWallet}`;
  }
}

async function readyPlayer(ids: twoPlayerGame_IDs, _playerType: PlayerType) {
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

async function getCreateGameRequest__ID_By_GameId(
  _gameID: number
): Promise<number | null> {
  const x = await drizzleDb
    .select()
    .from(createGameRequests)
    .innerJoin(
      createdGames,
      eq(createdGames.id, createGameRequests.createdGame)
    )
    .where(eq(createdGames.gameId, _gameID));

  if (x.length !== 1) return null;

  return x[0].create_game_requests.id;
}

async function getCreateGameRequest_ID_By_Identifier(
  _identifier: string
): Promise<number | null> {
  const x = await drizzleDb
    .select({ id: createGameRequests.id })
    .from(createGameRequests)
    .where(eq(createGameRequests.createGameIdentifier, _identifier));

  if (x.length !== 1) return null;

  return x[0].id;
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

async function getCreatedAndJoined_ID_By_GameID(
  _gameId: number,
  _joinPlayerNumber: number
): Promise<twoPlayerGame_IDs | undefined> {
  let joinResult = await drizzleDb
    .select({ createdGame_ID: createdGames.id, joinedGame_ID: joinedGames.id })
    .from(joinGameRequests)
    .innerJoin(
      createGameRequests,
      eq(createGameRequests.id, joinGameRequests.createGameRequestId)
    )
    .leftJoin(createdGames, eq(createdGames.id, createGameRequests.createdGame))
    .leftJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
    .where(
      and(
        eq(createdGames.gameId, _gameId),
        eq(joinedGames.gameId, _gameId),
        eq(joinedGames.playerNumber, _joinPlayerNumber)
      )
    );

  if (joinResult.length !== 1) return;

  const { createdGame_ID, joinedGame_ID } = joinResult[0];

  if (createdGame_ID === null || joinedGame_ID === null) return;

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

async function getJoinedGame_Id_By_gameIdAndJoinerPlayerNumber(
  _gameId: number,
  _joinPlayerNumber: number
): Promise<number | undefined> {
  const query = drizzleDb.query.joinedGames.findFirst({
    where: and(
      eq(joinedGames.gameId, _gameId),
      eq(joinedGames.playerNumber, _joinPlayerNumber)
    ),
    columns: {
      id: true,
    },
  });

  const result = await query;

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
  ids: twoPlayerGame_IDs,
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
  _createdGameId?: number,
  _privateGame?: { isPrivate: true; joinerAddress: WalletAddress }
): Promise<string> {
  const gameIdentifierString = `${_txHash}_${_creatorWallet}`;
  const game_identifier = encryptor
    .encrypt(Buffer.from(gameIdentifierString))
    .toString();

  const gameTypeIDObj = await drizzleDb.query.gameTypes.findFirst({
    where: eq(gameTypes.name, _gameType),
    columns: { id: true },
  });

  if (gameTypeIDObj === undefined) throw "invalid game type";

  await drizzleDb.insert(createGameRequests).values({
    gameTypeId: gameTypeIDObj.id,
    numberOfPlayers: _numberOfPlayers,
    creationHash: _txHash,
    creatorWallet: _creatorWallet,
    isCreated: _createdGameId !== undefined ? true : false,
    createdGame: _createdGameId,
    createGameIdentifier: game_identifier,
    isGamePrivate: _privateGame ? true : undefined,
    privateGameJoiner: _privateGame ? _privateGame.joinerAddress : undefined,
  });

  return game_identifier;
}

async function getCreatedGameIDWithHash(
  _txHash: Hash
): Promise<number | undefined> {
  const foundGame = await drizzleDb.query.createdGames.findFirst({
    where: eq(createdGames.hash, _txHash),
  });
  if (foundGame) return foundGame.id;
}

async function areAllPlayersReady(_gameID: number): Promise<boolean> {
  const areAllAreadyArr = await drizzleDb
    .select({
      isCreatorReady: createGameRequests.isCreatorReady,
      isJoinerReady: joinGameRequests.isJoinerReady,
    })
    .from(createGameRequests)
    .innerJoin(
      createdGames,
      eq(createdGames.id, createGameRequests.createdGame)
    )
    .innerJoin(
      joinGameRequests,
      eq(joinGameRequests.createGameRequestId, createGameRequests.id)
    )
    .innerJoin(joinedGames, eq(joinedGames.id, joinGameRequests.joinedGame))
    .where(
      or(eq(createdGames.gameId, _gameID), eq(joinedGames.gameId, _gameID))
    );

  return areAllAreadyArr.every(
    (record) => record.isCreatorReady && record.isJoinerReady
  );
}

async function getGameIdentifiers(
  _createdGame_ID: number
): Promise<GameIdentifiers | undefined> {
  const identifiersArr = await drizzleDb
    .select({
      createGameIdentifier: createGameRequests.createGameIdentifier,
      joinGameIdentifier: joinGameRequests.joinGameIdentifier,
    })
    .from(createGameRequests)
    .innerJoin(
      joinGameRequests,
      eq(joinGameRequests.createGameRequestId, createGameRequests.id)
    )
    .where(eq(createGameRequests.createdGame, _createdGame_ID));

  const joinGameIdentifiersArr = identifiersArr.map(
    (identifier) => identifier.joinGameIdentifier
  );

  if (identifiersArr.length === 0) return;

  return {
    joinGameIdentifiers: joinGameIdentifiersArr,
    createGameIdentifier: identifiersArr[0].createGameIdentifier,
  };
  // // const joinGameIdentifierPromise = drizzleDb
  // //   .selectDistinct({ joinGameIdentifier: joinGameRequests.joinGameIdentifier })
  // //   .from(joinGameRequests)
  // //   .where(eq(joinGameRequests.joinedGame, joinedGame_ID));

  // // const [createGameIdentifierArr, joinGameIdentifierArr] = await Promise.all([
  // //   createGameIdentifierPromise,
  // //   joinGameIdentifierPromise,
  // // ]);

  // const createGameIdentifier =
  //   createGameIdentifierArr[0] &&
  //   createGameIdentifierArr[0].createGameIdentifier;
  // const joinGameIdentifier =
  //   joinGameIdentifierArr[0] && joinGameIdentifierArr[0].joinGameIdentifier;

  // if (createGameIdentifier && joinGameIdentifier)
  //   return {
  //     createGameIdentifier,
  //     joinGameIdentifier,
  //   };

  // return false;
}

async function getGameTypeFromGameId(_gameId: number): Promise<GameType> {
  const gameTypeArr = await drizzleDb
    .select({ game: gameTypes.name })
    .from(createGameRequests)
    .innerJoin(
      createdGames,
      eq(createdGames.id, createGameRequests.createdGame)
    )
    .innerJoin(gameTypes, eq(gameTypes.id, createGameRequests.gameTypeId))
    .where(eq(createdGames.gameId, _gameId));

  if (gameTypeArr.length !== 1) throw "game type isn't defined for this gameId";

  const gameType = gameTypeArr[0].game;
  if (!isGameType(gameType))
    throw `game type is incorrectly saved in database:${gameType}`;

  return gameType;
}

async function getGamesAwaitingJoiner(
  gameType: GameType,
  params: GetGamesAwaitingJoinerQueryParams,
  joinerAddress: WalletAddress
) {
  const {
    gameID,
    creatorNftContract,
    joinerNftContract,
    creatorWalletAddress,
  } = params;

  let gamesAwaitingJoinerQuery = drizzleDb
    .select({
      gameID: createdGames.gameId,
      creationHash: createdGames.hash,
      creatorWallet: createdGames.creatorWallet,
      creatorNftContract: createdGames.creatorNftContract,
      joinerNftContract: createdGames.joinerNftContract,
      creatorNftId: createdGames.creatorNftId,
      isGamePrivate: createGameRequests.isGamePrivate,
    })
    .from(createGameRequests)
    .innerJoin(gameTypes, eq(gameTypes.name, gameType))
    .leftJoin(
      joinGameRequests,
      eq(joinGameRequests.createGameRequestId, createGameRequests.id)
    )
    .innerJoin(
      createdGames,
      eq(createdGames.id, createGameRequests.createdGame)
    )
    .where(
      and(
        isNull(joinGameRequests.id),
        or(
          isNull(createdGames.isGameRefunded),
          eq(createdGames.isGameRefunded, false)
        ),
        or(
          gameID !== undefined
            ? like(createdGames.gameId, `${gameID}%`)
            : undefined,
          creatorNftContract !== undefined
            ? like(createdGames.creatorNftContract, `%${creatorNftContract}%`)
            : undefined,
          joinerNftContract !== undefined
            ? like(createdGames.joinerNftContract, `%${joinerNftContract}%`)
            : undefined,
          creatorWalletAddress !== undefined
            ? like(createdGames.creatorWallet, `%${creatorWalletAddress}%`)
            : undefined
        ),
        or(
          or(
            eq(createGameRequests.isGamePrivate, false),
            isNull(createGameRequests.isGamePrivate)
          ),
          eq(createGameRequests.privateGameJoiner, joinerAddress)
        )
      )
    );

  const gamesAwaitingJoinerResults = await gamesAwaitingJoinerQuery;

  const openGames: OpenGames = { private: [], public: [] };

  gamesAwaitingJoinerResults.forEach((game) => {
    const singleGame = {
      gameID: game.gameID,
      creator: {
        wallet: game.creatorWallet as WalletAddress,
        nftContract: game.creatorNftContract as WalletAddress,
        nftID: game.creatorNftId,
      },
      joiner: {
        nftContract: game.joinerNftContract as WalletAddress,
      },
    };

    if (game.isGamePrivate) openGames.private.push(singleGame);
    else openGames.public.push(singleGame);
  });

  return { openGames };
}

// this is for the game proper, like wordle, highernumber etc. not for creating headToHeads
async function insertGameInTxAndGetDetails(
  _gameType: GameType,
  _headToHeadId: number,
  _playerId: number,
  _gameID: number,
  tx: Tx
): Promise<CreatedInTxDetails> {
  switch (_gameType) {
    case "wordle":
      return await wordle.insertInTxAndGetDetails(
        _headToHeadId,
        _playerId,
        _gameID,
        tx
      );
      break;
    case "higherNumber":
      await higherNumber.insertHeadToHeadInTx(_headToHeadId, _playerId, tx);
      return null;
      break;
    default:
      console.error("game type is invalid");
      console.table({ _gameType, _headToHeadId, playerId: _playerId, tx });
      throw `game type is invalid:${_gameType}`;
  }
}

export {
  getWalletFromRequestsTable,
  readyPlayer,
  getCreateGameRequest__ID_By_GameId,
  getCreateGameRequest_ID_By_Identifier,
  insert_JoinGameRequestAndGetIdentifier,
  getCreateGameRequestByCreationHash,
  addCreatedGameToRequest,
  getCreatedGame_Id_By_gameId,
  getJoinedGame_Id_By_gameIdAndJoinerPlayerNumber as getJoinedGame_Id_By_gameId,
  getGameReqByCreateGameReqId as getGameReqById,
  getIsPlayerReady,
  insertCreateGameRequestAndGetIdentifier,
  getCreatedGameIDWithHash as getCreatedGameWithHash,
  areAllPlayersReady,
  getCreatedAndJoined_ID_By_GameID,
  getGameIdentifiers,
  getCreateGameReqBy_GameId as getGameReqBy_GameId,
  getAllGameReqBy_JoinGameIdentifer,
  getJoinGameReqBy_JoinGameIdentifer,
  getJoinGameIdentifierFromJoinHash,
  getGameTypeFromGameId,
  insertGameInTxAndGetDetails as insertGameInTx,
  getGamesAwaitingJoiner,
};

interface GameIdentifiers {
  createGameIdentifier: string;
  joinGameIdentifiers: (string | null)[];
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
