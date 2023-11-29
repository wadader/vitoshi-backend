ALTER TABLE `created_games` ADD `creator_nft_contract` char(42) NOT NULL;--> statement-breakpoint
ALTER TABLE `created_games` ADD `joiner_nft_contract` char(42) NOT NULL;--> statement-breakpoint
ALTER TABLE `created_games` ADD `creator_nft_id` int NOT NULL;--> statement-breakpoint
ALTER TABLE `created_games` ADD `created_at` timestamp DEFAULT (now()) NOT NULL;--> statement-breakpoint
ALTER TABLE `joined_games` ADD `joiner_nft_id` int NOT NULL;--> statement-breakpoint
ALTER TABLE `joined_games` ADD `joined_at` timestamp DEFAULT (now()) NOT NULL;