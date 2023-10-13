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
ALTER TABLE `game_requests` ADD CONSTRAINT `game_requests_game_type_game_types_name_fk` FOREIGN KEY (`game_type`) REFERENCES `game_types`(`name`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `game_requests` ADD CONSTRAINT `game_requests_created_game_table_id_created_games_id_fk` FOREIGN KEY (`created_game_table_id`) REFERENCES `created_games`(`id`) ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `game_requests` ADD CONSTRAINT `game_requests_joined_game_table_id_joined_games_id_fk` FOREIGN KEY (`joined_game_table_id`) REFERENCES `joined_games`(`id`) ON DELETE no action ON UPDATE cascade;