import {
  mysqlTable,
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
  foreignKey,
  timestamp,
} from "drizzle-orm/mysql-core";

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
    traitId: int("trait_id")
      .references(() => traits.id)
      .notNull(),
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
    hasUserWon: boolean("has_user_won").notNull().default(false),
    attempts: int("attempts").notNull().default(0),
    startTime: bigint("start_time", { mode: "number" }).notNull(),
    endTime: bigint("end_time", { mode: "number" }),
    playTime: bigint("play_time", { mode: "number" }),
    score: double("score"),
    normalizedScore: float("normalized_score"),
    headToHeadId: int("head_to_head_id").references(() => headToHead.id),
    isWordleComplete: boolean("is_wordle_complete").notNull().default(false),
  },
  (table) => {
    return {
      playerId: index("player_id").on(table.playerId),
      wordlesWordleId: primaryKey(table.wordleId),
    };
  }
);

export const gameTypes = mysqlTable("game_types", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 256 }).unique().notNull(),
});

export const createGameRequests = mysqlTable("create_game_requests", {
  id: int("id").primaryKey().autoincrement(),
  gameTypeId: int("game_type")
    .references(() => gameTypes.id)
    .notNull(),
  numberOfPlayers: int("number_of_players").notNull(),
  areAllJoinersReady: boolean("are_all_joiners_ready").notNull().default(false),
  creationHash: char("creation_tx_hash", { length: 66 }).unique().notNull(),
  creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
  createGameIdentifier: varchar("create_game_identifier", {
    length: 200,
  })
    .notNull()
    .unique(),
  isCreated: boolean("is_created").default(false).notNull(),
  createdGame: int("created_game_id").references(() => createdGames.id),
  isCreatorReady: boolean("is_creator_ready").notNull().default(false),
  isGameCompleted: boolean("is_game_complete").default(false).notNull(),
  isGameTied: boolean("is_game_tied").notNull().default(false),
  isGamePrivate: boolean("is_game_private"),
  privateGameJoiner: char("private_game_joiner", { length: 42 }),
});

export const joinGameRequests = mysqlTable("join_game_requests", {
  id: int("id").primaryKey().autoincrement(),
  isJoined: boolean("is_joined").default(false).notNull(),
  joinHash: char("join_tx_hash", { length: 66 }).unique(),
  joinerWallet: char("joiner_wallet", { length: 42 }),
  playerNumber: int("player_number").notNull(),
  joinGameIdentifier: varchar("join_game_identifier", { length: 200 }).unique(),
  joinedGame: int("joined_game_table_id").references(() => joinedGames.id),
  isJoinerReady: boolean("is_joiner_ready").notNull().default(false),
  createGameRequestId: int("game_request_id")
    .references(() => createGameRequests.id)
    .notNull(),
});

export const createdGames = mysqlTable("created_games", {
  id: int("id").primaryKey().autoincrement(),
  hash: char("tx_hash", { length: 66 }).unique().notNull(),
  creatorWallet: char("creator_wallet", { length: 42 }).notNull(),
  creatorNftContract: char("creator_nft_contract", { length: 42 }).notNull(),
  joinerNftContract: char("joiner_nft_contract", { length: 42 }).notNull(),
  creatorNftId: int("creator_nft_id").notNull(),
  gameId: int("game_id").unique().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  isGameRefunded: boolean("is_game_refunded"),
});

export const joinedGames = mysqlTable("joined_games", {
  id: int("id").primaryKey().autoincrement(),
  hash: char("tx_hash", { length: 66 }).unique().notNull(),
  joinerWallet: char("joiner_wallet", { length: 42 }).notNull(),
  joinerNftId: int("joiner_nft_id").notNull(),
  playerNumber: int("player_number").notNull(),
  gameId: int("game_id").notNull(),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
});

export const higherNumbers = mysqlTable("higher_numbers", {
  id: int("id").primaryKey().autoincrement(),
  playerId: int("player_id")
    .notNull()
    .references(() => players.playerId),
  submittedNumber: int("submitted_number"),
  isHigherNumberComplete: boolean("is_higher_number_complete")
    .notNull()
    .default(false),
  headToHeadId: int("hthr_id").references(() => headToHead.id),
});

export const headToHead = mysqlTable("head_to_head", {
  id: int("id").primaryKey().autoincrement(),
  isHeadToHead: boolean("is_head_to_head").notNull(),
  isCreator: boolean("is_creator_game").notNull(),
  isJoiner: boolean("is_joiner_game").notNull(),
  createGameRequestId: int("cgr_id").references(() => createGameRequests.id),
  joinGameRequestId: int("jgr_id").references(() => joinGameRequests.id),
});

export const winners = mysqlTable("winners", {
  id: int("id").primaryKey().autoincrement(),
  winningGame: int("winner")
    .references(() => headToHead.id)
    .notNull(),
});
