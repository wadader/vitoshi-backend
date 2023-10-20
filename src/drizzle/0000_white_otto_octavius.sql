CREATE TABLE `contestant_traits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`contestant_id` int,
	`trait_id` int,
	`trait_value_id` int,
	CONSTRAINT `contestant_traits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contestants` (
	`id` int NOT NULL,
	CONSTRAINT `contestants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `created_games` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tx_hash` char(66) NOT NULL,
	`creator_wallet` char(42) NOT NULL,
	`created_game_id` bigint NOT NULL,
	`is_game_refunded` boolean,
	CONSTRAINT `created_games_id` PRIMARY KEY(`id`),
	CONSTRAINT `created_games_tx_hash_unique` UNIQUE(`tx_hash`),
	CONSTRAINT `created_games_created_game_id_unique` UNIQUE(`created_game_id`)
);
--> statement-breakpoint
CREATE TABLE `encrypted_data` (
	`id` int AUTO_INCREMENT NOT NULL,
	`iv` varbinary(16) NOT NULL,
	CONSTRAINT `encrypted_data_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `game_requests` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`game_type` varchar(256) NOT NULL,
	`creation_tx_hash` char(66) NOT NULL,
	`creator_wallet` char(42) NOT NULL,
	`create_game_identifier` varchar(200) NOT NULL,
	`is_created` boolean NOT NULL DEFAULT false,
	`is_joined` boolean NOT NULL DEFAULT false,
	`join_tx_hash` char(66),
	`joiner_wallet` char(42),
	`join_game_identifier` varchar(200),
	`created_game_table_id` bigint,
	`joined_game_table_id` bigint,
	`is_creator_ready` boolean,
	`is_joiner_ready` boolean,
	`can_start_game` boolean NOT NULL DEFAULT false,
	CONSTRAINT `game_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `game_requests_creation_tx_hash_unique` UNIQUE(`creation_tx_hash`),
	CONSTRAINT `game_requests_join_tx_hash_unique` UNIQUE(`join_tx_hash`)
);
--> statement-breakpoint
CREATE TABLE `game_types` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	CONSTRAINT `game_types_id` PRIMARY KEY(`id`),
	CONSTRAINT `game_types_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `generated_number` (
	`id` int AUTO_INCREMENT NOT NULL,
	`generated_number` int NOT NULL,
	CONSTRAINT `generated_number_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `joined_games` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tx_hash` char(66) NOT NULL,
	`joiner_wallet` char(42) NOT NULL,
	`joined_game_id` bigint NOT NULL,
	CONSTRAINT `joined_games_id` PRIMARY KEY(`id`),
	CONSTRAINT `joined_games_tx_hash_unique` UNIQUE(`tx_hash`),
	CONSTRAINT `joined_games_joined_game_id_unique` UNIQUE(`joined_game_id`)
);
--> statement-breakpoint
CREATE TABLE `login` (
	`nonce` varchar(36) NOT NULL,
	CONSTRAINT `login_nonce` PRIMARY KEY(`nonce`)
);
--> statement-breakpoint
CREATE TABLE `players` (
	`player_id` int AUTO_INCREMENT NOT NULL,
	`user_address` char(42) NOT NULL,
	`user_name` varchar(22) NOT NULL,
	`pfp_location` varchar(255) NOT NULL,
	CONSTRAINT `players_player_id` PRIMARY KEY(`player_id`),
	CONSTRAINT `pfp_location` UNIQUE(`pfp_location`),
	CONSTRAINT `user_address` UNIQUE(`user_address`),
	CONSTRAINT `user_name` UNIQUE(`user_name`)
);
--> statement-breakpoint
CREATE TABLE `trait_values` (
	`id` int AUTO_INCREMENT NOT NULL,
	`trait_id` int NOT NULL,
	`value` varchar(100) NOT NULL,
	CONSTRAINT `trait_values_id` PRIMARY KEY(`id`),
	CONSTRAINT `unique_value_per_trait` UNIQUE(`trait_id`,`value`)
);
--> statement-breakpoint
CREATE TABLE `traits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`trait_type` varchar(50) NOT NULL,
	CONSTRAINT `traits_id` PRIMARY KEY(`id`),
	CONSTRAINT `unique_trait_type` UNIQUE(`trait_type`)
);
--> statement-breakpoint
CREATE TABLE `wallet` (
	`id` int AUTO_INCREMENT NOT NULL,
	`address` varchar(42) NOT NULL,
	`balance` decimal(32,0) NOT NULL DEFAULT '0',
	CONSTRAINT `wallet_id` PRIMARY KEY(`id`),
	CONSTRAINT `address` UNIQUE(`address`)
);
--> statement-breakpoint
CREATE TABLE `wordles` (
	`wordle_id` int AUTO_INCREMENT NOT NULL,
	`word` varchar(255) NOT NULL,
	`player_id` int NOT NULL,
	`is_wordle_running` boolean NOT NULL,
	`has_user_won` boolean NOT NULL,
	`attempts` int NOT NULL,
	`start_time` bigint NOT NULL,
	`end_time` bigint,
	`play_time` bigint,
	`score` double,
	`normalized_score` float,
	CONSTRAINT `wordles_wordle_id` PRIMARY KEY(`wordle_id`)
);
--> statement-breakpoint
CREATE INDEX `player_id` ON `wordles` (`player_id`);--> statement-breakpoint
ALTER TABLE `contestant_traits` ADD CONSTRAINT `contestant_traits_contestant_id_contestants_id_fk` FOREIGN KEY (`contestant_id`) REFERENCES `contestants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `contestant_traits` ADD CONSTRAINT `contestant_traits_trait_id_traits_id_fk` FOREIGN KEY (`trait_id`) REFERENCES `traits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `contestant_traits` ADD CONSTRAINT `contestant_traits_trait_value_id_trait_values_id_fk` FOREIGN KEY (`trait_value_id`) REFERENCES `trait_values`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `game_requests` ADD CONSTRAINT `game_requests_game_type_game_types_name_fk` FOREIGN KEY (`game_type`) REFERENCES `game_types`(`name`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `game_requests` ADD CONSTRAINT `game_requests_created_game_table_id_created_games_id_fk` FOREIGN KEY (`created_game_table_id`) REFERENCES `created_games`(`id`) ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `game_requests` ADD CONSTRAINT `game_requests_joined_game_table_id_joined_games_id_fk` FOREIGN KEY (`joined_game_table_id`) REFERENCES `joined_games`(`id`) ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `trait_values` ADD CONSTRAINT `trait_values_trait_id_traits_id_fk` FOREIGN KEY (`trait_id`) REFERENCES `traits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `wordles` ADD CONSTRAINT `wordles_player_id_players_player_id_fk` FOREIGN KEY (`player_id`) REFERENCES `players`(`player_id`) ON DELETE no action ON UPDATE no action;