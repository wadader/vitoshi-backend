// import {
//   mysqlTable,
//   bigint,
//   varchar,
//   char,
//   boolean,
// } from "drizzle-orm/mysql-core";

// const gameTypes = mysqlTable("game_types", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   name: varchar("name", { length: 256 }).unique().notNull(),
// });

// const gameRequests = mysqlTable("game_requests", {
//   id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
//   gameType: varchar("game_type", { length: 256 })
//     .references(() => gameTypes.name)
//     .notNull(),
//   creationHash: char("creation_tx_hash", { length: 66 }).unique().notNull(),
//   creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
//   createGameIdentifier: varchar("create_game_identifier", {
//     length: 200,
//   }).notNull(),
//   isCreated: boolean("is_created").default(false).notNull(),
//   isJoined: boolean("is_joined").default(false).notNull(),
//   joinHash: char("join_tx_hash", { length: 66 }).unique(),
//   joinerWallet: char("joiner_wallet", { length: 42 }),
//   joinGameIdentifier: varchar("join_game_identifier", { length: 200 }),
//   createdGame: bigint("created_game_table_id", { mode: "number" }).references(
//     () => createdGames.id
//   ),
//   joinedGame: bigint("joined_game_table_id", { mode: "number" }).references(
//     () => joinedGames.id
//   ),
//   isCreatorReady: boolean("is_creator_ready"),
//   isJoinerReady: boolean("is_joiner_ready"),
//   canStartGame: boolean("can_start_game").default(false).notNull(),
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
