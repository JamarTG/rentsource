CREATE TABLE `wanted_posts` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`title` varchar(120) NOT NULL,
	`description` text NOT NULL,
	`category_id` bigint unsigned NOT NULL,
	`parish_id` bigint unsigned NOT NULL,
	`budget_cents` bigint unsigned,
	`budget_period` enum('hour','day','weekend','week','month','event'),
	`needed_from` date,
	`needed_until` date,
	`status` enum('open','closed','removed') NOT NULL DEFAULT 'open',
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `wanted_posts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `conversations` MODIFY COLUMN `listing_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `conversations` ADD `wanted_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_wanted_owner_uq` UNIQUE(`wanted_id`,`owner_id`);--> statement-breakpoint
ALTER TABLE `wanted_posts` ADD CONSTRAINT `wanted_posts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `wanted_posts` ADD CONSTRAINT `wanted_posts_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `wanted_posts` ADD CONSTRAINT `wanted_posts_parish_id_parishes_id_fk` FOREIGN KEY (`parish_id`) REFERENCES `parishes`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `wanted_posts_status_idx` ON `wanted_posts` (`status`,`expires_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `wanted_posts_user_idx` ON `wanted_posts` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `wanted_posts_category_idx` ON `wanted_posts` (`category_id`,`status`);--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_wanted_id_wanted_posts_id_fk` FOREIGN KEY (`wanted_id`) REFERENCES `wanted_posts`(`id`) ON DELETE cascade ON UPDATE no action;