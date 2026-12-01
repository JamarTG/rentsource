CREATE TABLE `listing_reports` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`reporter_id` bigint unsigned NOT NULL,
	`reason` enum('scam','prohibited','misleading','unavailable','offensive','other') NOT NULL,
	`details` varchar(500),
	`resolved_at` datetime(3),
	`resolved_by` bigint unsigned,
	`resolution` enum('dismissed','removed'),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `listing_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `listing_reports_listing_reporter_uq` UNIQUE(`listing_id`,`reporter_id`)
);
--> statement-breakpoint
ALTER TABLE `listings` ADD `report_hidden_at` datetime(3);--> statement-breakpoint
ALTER TABLE `listing_reports` ADD CONSTRAINT `listing_reports_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listing_reports` ADD CONSTRAINT `listing_reports_reporter_id_users_id_fk` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listing_reports` ADD CONSTRAINT `listing_reports_resolved_by_users_id_fk` FOREIGN KEY (`resolved_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `listing_reports_open_idx` ON `listing_reports` (`resolved_at`,`created_at`);