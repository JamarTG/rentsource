CREATE TABLE `listing_photos` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`storage_key` varchar(100) NOT NULL,
	`width` int unsigned NOT NULL,
	`height` int unsigned NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `listing_photos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `listings` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`owner_id` bigint unsigned NOT NULL,
	`category_id` bigint unsigned NOT NULL,
	`parish_id` bigint unsigned NOT NULL,
	`slug` varchar(160) NOT NULL,
	`title` varchar(120) NOT NULL,
	`description` text NOT NULL,
	`price_cents` bigint unsigned NOT NULL,
	`price_period` enum('hour','day','weekend','week','month','event') NOT NULL,
	`area` varchar(80),
	`pickup_available` boolean NOT NULL DEFAULT true,
	`delivery_available` boolean NOT NULL DEFAULT false,
	`delivery_notes` varchar(500),
	`availability_status` enum('available','check_with_owner','unavailable') NOT NULL DEFAULT 'check_with_owner',
	`availability_updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`conditions` text,
	`deposit_cents` bigint unsigned,
	`deposit_notes` varchar(500),
	`status` enum('draft','pending_review','pending_payment','active','paused','expired','rejected','suspended') NOT NULL DEFAULT 'draft',
	`moderation_reason` varchar(500),
	`submitted_at` datetime(3),
	`approved_at` datetime(3),
	`activated_at` datetime(3),
	`expires_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `listings_id` PRIMARY KEY(`id`),
	CONSTRAINT `listings_slug_uq` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `moderation_actions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`listing_id` bigint unsigned NOT NULL,
	`admin_id` bigint unsigned NOT NULL,
	`action` enum('approve','reject','suspend','reinstate') NOT NULL,
	`reason` varchar(500),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `moderation_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `owner_contact_settings` (
	`user_id` bigint unsigned NOT NULL,
	`show_email` boolean NOT NULL DEFAULT true,
	`phone_number` varchar(32),
	`show_phone` boolean NOT NULL DEFAULT false,
	`whatsapp_number` varchar(32),
	`show_whatsapp` boolean NOT NULL DEFAULT false,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `owner_contact_settings_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `listing_photos` ADD CONSTRAINT `listing_photos_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listings` ADD CONSTRAINT `listings_owner_id_users_id_fk` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listings` ADD CONSTRAINT `listings_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `listings` ADD CONSTRAINT `listings_parish_id_parishes_id_fk` FOREIGN KEY (`parish_id`) REFERENCES `parishes`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `moderation_actions` ADD CONSTRAINT `moderation_actions_listing_id_listings_id_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `moderation_actions` ADD CONSTRAINT `moderation_actions_admin_id_users_id_fk` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `owner_contact_settings` ADD CONSTRAINT `owner_contact_settings_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `listing_photos_listing_idx` ON `listing_photos` (`listing_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `listings_owner_idx` ON `listings` (`owner_id`,`status`);--> statement-breakpoint
CREATE INDEX `listings_status_expires_idx` ON `listings` (`status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `listings_status_activated_idx` ON `listings` (`status`,`activated_at`);--> statement-breakpoint
CREATE INDEX `listings_status_price_idx` ON `listings` (`status`,`price_cents`);--> statement-breakpoint
CREATE INDEX `listings_category_status_idx` ON `listings` (`category_id`,`status`);--> statement-breakpoint
CREATE INDEX `listings_parish_status_idx` ON `listings` (`parish_id`,`status`);--> statement-breakpoint
CREATE INDEX `moderation_actions_listing_idx` ON `moderation_actions` (`listing_id`);