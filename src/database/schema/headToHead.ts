// import {
//   mysqlTable,
//   bigint,
//   varchar,
//   char,
//   boolean,
//   int,
// } from "drizzle-orm/mysql-core";

// const gameTypes = mysqlTable("game_types", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   name: varchar("name", { length: 256 }).unique().notNull(),
// });

// const createGameRequests = mysqlTable("create_game_requests", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   gameType: varchar("game_type", { length: 256 })
//     .references(() => gameTypes.name)
//     .notNull(),
//   numberOfPlayers: int("number_of_players").notNull(),
//   areAllJoinersReady: boolean("are_all_joiners_ready").notNull().default(false),
//   creationHash: char("creation_tx_hash", { length: 66 }).unique().notNull(),
//   creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
//   createGameIdentifier: varchar("create_game_identifier", {
//     length: 200,
//   }).notNull(),
//   isCreated: boolean("is_created").default(false).notNull(),
//   createdGame: bigint("created_game_id", { mode: "number" }).references(
//     () => createdGames.id
//   ),
//   isCreatorReady: boolean("is_creator_ready"),
//   canStartGame: boolean("can_start_game").default(false).notNull(),
// });

// const joinGameRequests = mysqlTable("game_requests", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   isJoined: boolean("is_joined").default(false).notNull(),
//   joinHash: char("join_tx_hash", { length: 66 }).unique(),
//   joinerWallet: char("joiner_wallet", { length: 42 }),
//   joinGameIdentifier: varchar("join_game_identifier", { length: 200 }),
//   joinedGame: bigint("joined_game_table_id", { mode: "number" }).references(
//     () => joinedGames.id
//   ),
//   isJoinerReady: boolean("is_joiner_ready"),
//   gameRequestId: int("game_request_id").references(() => createGameRequests.id),
// });

// const createdGames = mysqlTable("created_games", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   hash: char("tx_hash", { length: 66 }).unique().notNull(),
//   creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
//   gameId: bigint("created_game_id", { mode: "number" }).unique().notNull(),
//   isGameRefunded: boolean("is_game_refunded"),
// });

// const joinedGames = mysqlTable("joined_games", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   hash: char("tx_hash", { length: 66 }).unique().notNull(),
//   joinerWallet: char("joiner_wallet", { length: 42 }).notNull(),
//   gameId: bigint("joined_game_id", { mode: "number" }).unique().notNull(),
// });

// const higherNumbers = mysqlTable("higher_numbers", {
//   id: int("id").autoincrement().notNull(),
//   playerId: int("player_id")
//     .notNull()
//     .references(() => players.playerId),
//   isHigherNumberRunning: boolean("is_higher_number_running")
//     .default(false)
//     .notNull(),
//   submittedNumber: int("submitted_number"),
//   isHeadToHead: boolean("is_head_to_head").notNull(),
//   headToHeadRecordId: int("head_to_head_record_id").references(
//     () => headToHeadRecords.id
//   ),
// });

// const headToHeadRecords = mysqlTable("head_to_head_records", {
//   id: int("id").autoincrement().notNull(),
//   isCreator: boolean("is_creator_game").notNull(),
//   isJoiner: boolean("is_joiner_game").notNull(),
//   createGameRequestId: int("create_game_request_id").references(
//     () => createGameRequests.id
//   ),
//   joinGameRequestId: int("join_game_request_id").references(
//     () => joinGameRequests.id
//   ),
// });
