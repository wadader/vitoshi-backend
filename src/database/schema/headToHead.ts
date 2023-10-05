import {
  mysqlTable,
  bigint,
  varchar,
  char,
  boolean,
} from "drizzle-orm/mysql-core";

export const gameTypes = mysqlTable("game_types", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  name: varchar("name", { length: 256 }).unique().notNull(),
});

export const createGameRequests = mysqlTable("create_game_requests", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  gameType: varchar("game_type", { length: 256 })
    .references(() => gameTypes.name)
    .notNull(),
  hash: char("tx_hash", { length: 66 }).unique().notNull(),
  creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
  gameIdentifier: varchar("game_identifier", { length: 200 }).notNull(),
  isCreated: boolean("is_created").default(false).notNull(),
  createdGame: bigint("created_game_id", { mode: "number" }).references(
    () => createdGames.id,
    { onUpdate: "cascade" }
  ),
});

export const createdGames = mysqlTable("created_games", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  hash: char("tx_hash", { length: 66 }).unique().notNull(),
  creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
  gameId: bigint("created_game_id", { mode: "number" }).unique().notNull(),
  isGameRefunded: boolean("is_game_refunded"),
});
