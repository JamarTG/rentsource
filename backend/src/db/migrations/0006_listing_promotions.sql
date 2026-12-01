CREATE TABLE `listing_promotions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`type` enum('featured','boost') NOT NULL,
	`starts_at` datetime(3) NOT NULL,
	`ends_at` datetime(3) NOT NULL,
	`cancelled_at` datetime(3),
	`source` enum('admin','purchase') NOT NULL DEFAULT 'admin',
	`granted_by` bigint unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `listing_promotions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `listing_promotions` ADD CONSTRAINT `listing_promotions_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listing_promotions` ADD CONSTRAINT `listing_promotions_granted_by_users_id_fk` FOREIGN KEY (`granted_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `listing_promotions_listing_idx` ON `listing_promotions` (`listing_id`,`ends_at`);--> statement-breakpoint
CREATE INDEX `listing_promotions_active_idx` ON `listing_promotions` (`type`,`ends_at`,`starts_at`);