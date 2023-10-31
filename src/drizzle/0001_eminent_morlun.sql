ALTER TABLE `winners` DROP FOREIGN KEY `winners_cgr_id_create_game_requests_id_fk`;
--> statement-breakpoint
ALTER TABLE `winners` DROP COLUMN `cgr_id`;