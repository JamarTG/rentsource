CREATE TABLE `favourites` (
	`user_id` bigint unsigned NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `favourites_user_id_listing_id_pk` PRIMARY KEY(`user_id`,`listing_id`)
);
--> statement-breakpoint
ALTER TABLE `favourites` ADD CONSTRAINT `favourites_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `favourites` ADD CONSTRAINT `favourites_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `favourites_listing_idx` ON `favourites` (`listing_id`);