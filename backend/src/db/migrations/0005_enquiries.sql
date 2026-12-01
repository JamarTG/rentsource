CREATE TABLE `enquiries` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`owner_id` bigint unsigned NOT NULL,
	`renter_id` bigint unsigned NOT NULL,
	`listing_title` varchar(120) NOT NULL,
	`renter_name` varchar(120) NOT NULL,
	`renter_email` varchar(254) NOT NULL,
	`renter_phone` varchar(32),
	`start_date` date NOT NULL,
	`end_date` date,
	`fulfilment` enum('pickup','delivery','either') NOT NULL,
	`message` text NOT NULL,
	`status` enum('new','replied','closed') NOT NULL DEFAULT 'new',
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `enquiries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `email_outbox` ADD `reply_to` varchar(254);--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_owner_id_users_id_fk` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_renter_id_users_id_fk` FOREIGN KEY (`renter_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `enquiries_owner_idx` ON `enquiries` (`owner_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `enquiries_renter_idx` ON `enquiries` (`renter_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `enquiries_renter_listing_idx` ON `enquiries` (`renter_id`,`listing_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `enquiries_listing_idx` ON `enquiries` (`listing_id`);