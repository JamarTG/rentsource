CREATE TABLE `business_verifications` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`package_id` bigint unsigned,
	`business_name` varchar(120) NOT NULL,
	`registration_number` varchar(40) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`address` varchar(200) NOT NULL,
	`website` varchar(200),
	`status` enum('pending','approved','rejected','revoked') NOT NULL DEFAULT 'pending',
	`fee_cents` bigint unsigned NOT NULL,
	`duration_days` int NOT NULL,
	`payment_note` varchar(200),
	`decision_reason` varchar(500),
	`reviewed_by` bigint unsigned,
	`reviewed_at` datetime(3),
	`verified_until` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `business_verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `listing_packages` MODIFY COLUMN `kind` enum('listing','featured','boost','verification') NOT NULL;--> statement-breakpoint
ALTER TABLE `order_items` MODIFY COLUMN `kind` enum('listing','featured','boost','verification') NOT NULL;--> statement-breakpoint
ALTER TABLE `business_verifications` ADD CONSTRAINT `business_verifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `business_verifications` ADD CONSTRAINT `business_verifications_package_id_listing_packages_id_fk` FOREIGN KEY (`package_id`) REFERENCES `listing_packages`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `business_verifications` ADD CONSTRAINT `business_verifications_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `business_verifications_user_idx` ON `business_verifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `business_verifications_status_idx` ON `business_verifications` (`status`,`created_at`);