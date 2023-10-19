import {
  mysqlTable,
  mysqlSchema,
  AnyMySqlColumn,
  foreignKey,
  primaryKey,
  int,
  unique,
  bigint,
  char,
  boolean,
  varbinary,
  varchar,
  decimal,
  index,
  double,
  float,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

export const contestantTraits = mysqlTable(
  "contestant_traits",
  {
    id: int("id").autoincrement().notNull(),
    contestantId: int("contestant_id").references(() => contestants.id),
    traitId: int("trait_id").references(() => traits.id),
    traitValueId: int("trait_value_id").references(() => traitValues.id),
  },
  (table) => {
    return {
      contestantTraitsId: primaryKey(table.id),
    };
  }
);

export const contestants = mysqlTable(
  "contestants",
  {
    id: int("id").notNull(),
  },
  (table) => {
    return {
      contestantsId: primaryKey(table.id),
    };
  }
);

export const encryptedData = mysqlTable(
  "encrypted_data",
  {
    id: int("id").autoincrement().notNull(),
    iv: varbinary("iv", { length: 16 }).notNull(),
  },
  (table) => {
    return {
      encryptedDataId: primaryKey(table.id),
    };
  }
);

export const generatedNumber = mysqlTable(
  "generated_number",
  {
    id: int("id").autoincrement().notNull(),
    generatedNumber: int("generated_number").notNull(),
  },
  (table) => {
    return {
      generatedNumberId: primaryKey(table.id),
    };
  }
);

export const kyselyMigration = mysqlTable(
  "kysely_migration",
  {
    name: varchar("name", { length: 255 }).notNull(),
    timestamp: varchar("timestamp", { length: 255 }).notNull(),
  },
  (table) => {
    return {
      kyselyMigrationName: primaryKey(table.name),
    };
  }
);

export const kyselyMigrationLock = mysqlTable(
  "kysely_migration_lock",
  {
    id: varchar("id", { length: 255 }).notNull(),
    isLocked: int("is_locked").default(0).notNull(),
  },
  (table) => {
    return {
      kyselyMigrationLockId: primaryKey(table.id),
    };
  }
);

export const login = mysqlTable(
  "login",
  {
    nonce: varchar("nonce", { length: 36 }).notNull(),
  },
  (table) => {
    return {
      loginNonce: primaryKey(table.nonce),
    };
  }
);

export const players = mysqlTable(
  "players",
  {
    playerId: int("player_id").autoincrement().notNull(),
    userAddress: char("user_address", { length: 42 }).notNull(),
    userName: varchar("user_name", { length: 22 }).notNull(),
    pfpLocation: varchar("pfp_location", { length: 255 }).notNull(),
  },
  (table) => {
    return {
      playersPlayerId: primaryKey(table.playerId),
      pfpLocation: unique("pfp_location").on(table.pfpLocation),
      userAddress: unique("user_address").on(table.userAddress),
      userName: unique("user_name").on(table.userName),
    };
  }
);

export const traitValues = mysqlTable(
  "trait_values",
  {
    id: int("id").autoincrement().notNull(),
    traitId: int("trait_id").references(() => traits.id),
    value: varchar("value", { length: 100 }).notNull(),
  },
  (table) => {
    return {
      traitValuesId: primaryKey(table.id),
      uniqueValuePerTrait: unique("unique_value_per_trait").on(
        table.traitId,
        table.value
      ),
    };
  }
);

export const traits = mysqlTable(
  "traits",
  {
    id: int("id").autoincrement().notNull(),
    traitType: varchar("trait_type", { length: 50 }).notNull(),
  },
  (table) => {
    return {
      traitsId: primaryKey(table.id),
      uniqueTraitType: unique("unique_trait_type").on(table.traitType),
    };
  }
);

export const wallet = mysqlTable(
  "wallet",
  {
    id: int("id").autoincrement().notNull(),
    address: varchar("address", { length: 42 }).notNull(),
    balance: decimal("balance", { precision: 32, scale: 0 })
      .default("0")
      .notNull(),
  },
  (table) => {
    return {
      walletId: primaryKey(table.id),
      address: unique("address").on(table.address),
    };
  }
);

export const wordles = mysqlTable(
  "wordles",
  {
    wordleId: int("wordle_id").autoincrement().notNull(),
    word: varchar("word", { length: 255 }).notNull(),
    playerId: int("player_id")
      .notNull()
      .references(() => players.playerId),
    isWordleRunning: boolean("is_wordle_running").notNull(),
    hasUserWon: boolean("has_user_won").notNull(),
    attempts: int("attempts").notNull(),
    startTime: bigint("start_time", { mode: "number" }).notNull(),
    endTime: bigint("end_time", { mode: "number" }),
    playTime: bigint("play_time", { mode: "number" }),
    score: double("score"),
    normalizedScore: float("normalized_score"),
  },
  (table) => {
    return {
      playerId: index("player_id").on(table.playerId),
      wordlesWordleId: primaryKey(table.wordleId),
    };
  }
);

export const gameTypes = mysqlTable("game_types", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  name: varchar("name", { length: 256 }).unique().notNull(),
});

export const gameRequests = mysqlTable("game_requests", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  gameType: varchar("game_type", { length: 256 })
    .references(() => gameTypes.name)
    .notNull(),
  creationHash: char("creation_tx_hash", { length: 66 }).unique().notNull(),
  creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
  createGameIdentifier: varchar("create_game_identifier", {
    length: 200,
  }).notNull(),
  isCreated: boolean("is_created").default(false).notNull(),
  isJoined: boolean("is_joined").default(false).notNull(),
  joinHash: char("join_tx_hash", { length: 66 }).unique(),
  joinerWallet: char("joiner_wallet", { length: 42 }),
  joinGameIdentifier: varchar("join_game_identifier", { length: 200 }),
  createdGame: bigint("created_game_table_id", { mode: "number" }).references(
    () => createdGames.id,
    { onUpdate: "cascade" }
  ),
  joinedGame: bigint("joined_game_table_id", { mode: "number" }).references(
    () => joinedGames.id,
    { onUpdate: "cascade" }
  ),
  isCreatorReady: boolean("is_creator_ready"),
  isJoinerReady: boolean("is_joiner_ready"),
  canStartGame: boolean("can_start_game").default(false).notNull(),
});

export const createdGames = mysqlTable("created_games", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  hash: char("tx_hash", { length: 66 }).unique().notNull(),
  creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
  gameId: bigint("created_game_id", { mode: "number" }).unique().notNull(),
  isGameRefunded: boolean("is_game_refunded"),
});

export const joinedGames = mysqlTable("joined_games", {
  id: bigint("id", { mode: "number" }).primaryKey().autoincrement(),
  hash: char("tx_hash", { length: 66 }).unique().notNull(),
  joinerWallet: char("joiner_wallet", { length: 42 }).notNull(),
  gameId: bigint("joined_game_id", { mode: "number" }).unique().notNull(),
});
