-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations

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
CREATE TABLE `create_game_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`game_type` int NOT NULL,
	`number_of_players` int NOT NULL,
	`are_all_joiners_ready` tinyint NOT NULL DEFAULT 0,
	`creation_tx_hash` char(66) NOT NULL,
	`creator_wallet` char(42) NOT NULL,
	`create_game_identifier` varchar(200) NOT NULL,
	`is_created` tinyint NOT NULL DEFAULT 0,
	`created_game_id` int,
	`is_creator_ready` tinyint NOT NULL DEFAULT 0,
	`is_game_complete` tinyint NOT NULL DEFAULT 0,
	CONSTRAINT `create_game_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `create_game_requests_create_game_identifier_unique` UNIQUE(`create_game_identifier`),
	CONSTRAINT `create_game_requests_creation_tx_hash_unique` UNIQUE(`creation_tx_hash`)
);
--> statement-breakpoint
CREATE TABLE `created_games` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tx_hash` char(66) NOT NULL,
	`creator_wallet` char(42) NOT NULL,
	`created_game_id` int NOT NULL,
	`is_game_refunded` tinyint,
	CONSTRAINT `created_games_id` PRIMARY KEY(`id`),
	CONSTRAINT `created_games_created_game_id_unique` UNIQUE(`created_game_id`),
	CONSTRAINT `created_games_tx_hash_unique` UNIQUE(`tx_hash`)
);
--> statement-breakpoint
CREATE TABLE `encrypted_data` (
	`id` int AUTO_INCREMENT NOT NULL,
	`iv` varbinary(16) NOT NULL,
	CONSTRAINT `encrypted_data_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `game_types` (
	`id` int AUTO_INCREMENT NOT NULL,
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
CREATE TABLE `head_to_head` (
	`id` int AUTO_INCREMENT NOT NULL,
	`is_head_to_head` tinyint NOT NULL,
	`is_creator_game` tinyint NOT NULL,
	`is_joiner_game` tinyint NOT NULL,
	`cgr_id` int,
	`jgr_id` int,
	CONSTRAINT `head_to_head_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `higher_numbers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`player_id` int NOT NULL,
	`submitted_number` int,
	`hthr_id` int,
	CONSTRAINT `higher_numbers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `join_game_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`is_joined` tinyint NOT NULL DEFAULT 0,
	`join_tx_hash` char(66),
	`joiner_wallet` char(42),
	`player_number` int NOT NULL,
	`join_game_identifier` varchar(200),
	`joined_game_table_id` int,
	`is_joiner_ready` tinyint NOT NULL DEFAULT 0,
	`game_request_id` int NOT NULL,
	CONSTRAINT `join_game_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `join_game_requests_join_game_identifier_unique` UNIQUE(`join_game_identifier`),
	CONSTRAINT `join_game_requests_join_tx_hash_unique` UNIQUE(`join_tx_hash`)
);
--> statement-breakpoint
CREATE TABLE `joined_games` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tx_hash` char(66) NOT NULL,
	`joiner_wallet` char(42) NOT NULL,
	`player_number` int NOT NULL,
	`joined_game_id` int NOT NULL,
	CONSTRAINT `joined_games_id` PRIMARY KEY(`id`),
	CONSTRAINT `joined_games_tx_hash_unique` UNIQUE(`tx_hash`)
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
CREATE TABLE `winners` (
	`id` int AUTO_INCREMENT NOT NULL,
	`winner` int NOT NULL,
	CONSTRAINT `winners_id` PRIMARY KEY(`id`)
);
-- --> statement-breakpoint
-- CREATE TABLE `wordles` (
-- 	`wordle_id` int AUTO_INCREMENT NOT NULL,
-- 	`word` varchar(255) NOT NULL,
-- 	`player_id` int NOT NULL,
-- 	`is_wordle_running` tinyint NOT NULL,
-- 	`has_user_won` tinyint NOT NULL,
-- 	`attempts` int NOT NULL,
-- 	`start_time` bigint NOT NULL,
-- 	`end_time` bigint,
-- 	`play_time` bigint,
-- 	`score` double,
-- 	`normalized_score` float,
-- 	`head_to_head_id` int,
-- 	CONSTRAINT `wordles_wordle_id` PRIMARY KEY(`wordle_id`)
-- );

--> statement-breakpoint
-- CREATE INDEX `head_to_head_id` ON `wordles` (`head_to_head_id`);--> statement-breakpoint
-- CREATE INDEX `player_id` ON `wordles` (`player_id`);--> statement-breakpoint
ALTER TABLE `contestant_traits` ADD CONSTRAINT `contestant_traits_contestant_id_contestants_id_fk` FOREIGN KEY (`contestant_id`) REFERENCES `contestants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `contestant_traits` ADD CONSTRAINT `contestant_traits_trait_id_traits_id_fk` FOREIGN KEY (`trait_id`) REFERENCES `traits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `contestant_traits` ADD CONSTRAINT `contestant_traits_trait_value_id_trait_values_id_fk` FOREIGN KEY (`trait_value_id`) REFERENCES `trait_values`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `create_game_requests` ADD CONSTRAINT `create_game_requests_created_game_id_created_games_id_fk` FOREIGN KEY (`created_game_id`) REFERENCES `created_games`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `create_game_requests` ADD CONSTRAINT `create_game_requests_game_type_game_types_id_fk` FOREIGN KEY (`game_type`) REFERENCES `game_types`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `head_to_head` ADD CONSTRAINT `head_to_head_cgr_id_create_game_requests_id_fk` FOREIGN KEY (`cgr_id`) REFERENCES `create_game_requests`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `head_to_head` ADD CONSTRAINT `head_to_head_jgr_id_join_game_requests_id_fk` FOREIGN KEY (`jgr_id`) REFERENCES `join_game_requests`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `higher_numbers` ADD CONSTRAINT `higher_numbers_hthr_id_head_to_head_id_fk` FOREIGN KEY (`hthr_id`) REFERENCES `head_to_head`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `higher_numbers` ADD CONSTRAINT `higher_numbers_player_id_players_player_id_fk` FOREIGN KEY (`player_id`) REFERENCES `players`(`player_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `join_game_requests` ADD CONSTRAINT `join_game_requests_game_request_id_create_game_requests_id_fk` FOREIGN KEY (`game_request_id`) REFERENCES `create_game_requests`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `join_game_requests` ADD CONSTRAINT `join_game_requests_joined_game_table_id_joined_games_id_fk` FOREIGN KEY (`joined_game_table_id`) REFERENCES `joined_games`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `trait_values` ADD CONSTRAINT `trait_values_trait_id_traits_id_fk` FOREIGN KEY (`trait_id`) REFERENCES `traits`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `winners` ADD CONSTRAINT `winners_winner_head_to_head_id_fk` FOREIGN KEY (`winner`) REFERENCES `head_to_head`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- ALTER TABLE `wordles` ADD CONSTRAINT `wordles_ibfk_1` FOREIGN KEY (`player_id`) REFERENCES `players`(`player_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- ALTER TABLE `wordles` ADD CONSTRAINT `wordles_ibfk_2` FOREIGN KEY (`head_to_head_id`) REFERENCES `head_to_head`(`id`) ON DELETE no action ON UPDATE no action;
