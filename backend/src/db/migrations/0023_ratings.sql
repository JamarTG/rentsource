CREATE TABLE `ratings` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`renter_id` bigint unsigned NOT NULL,
	`owner_id` bigint unsigned NOT NULL,
	`enquiry_id` bigint unsigned,
	`stars` tinyint unsigned NOT NULL,
	`comment` varchar(500),
	`hidden_at` datetime(3),
	`report_reason` enum('fake','offensive','personal','other'),
	`report_details` varchar(500),
	`reported_by` bigint unsigned,
	`reported_at` datetime(3),
	`reviewed_at` datetime(3),
	`reviewed_by` bigint unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `ratings_id` PRIMARY KEY(`id`),
	CONSTRAINT `ratings_listing_renter_uq` UNIQUE(`listing_id`,`renter_id`)
);
--> statement-breakpoint
ALTER TABLE `ratings` ADD CONSTRAINT `ratings_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ratings` ADD CONSTRAINT `ratings_renter_id_users_id_fk` FOREIGN KEY (`renter_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ratings` ADD CONSTRAINT `ratings_owner_id_users_id_fk` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ratings` ADD CONSTRAINT `ratings_enquiry_id_enquiries_id_fk` FOREIGN KEY (`enquiry_id`) REFERENCES `enquiries`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ratings` ADD CONSTRAINT `ratings_reported_by_users_id_fk` FOREIGN KEY (`reported_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ratings` ADD CONSTRAINT `ratings_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ratings_listing_idx` ON `ratings` (`listing_id`,`hidden_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `ratings_owner_idx` ON `ratings` (`owner_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ratings_renter_idx` ON `ratings` (`renter_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ratings_reported_idx` ON `ratings` (`reported_at`);