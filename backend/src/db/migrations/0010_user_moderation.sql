CREATE TABLE `user_moderation_actions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`admin_id` bigint unsigned NOT NULL,
	`action` enum('ban','unban','verify_email') NOT NULL,
	`reason` varchar(500),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_moderation_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `suspended_at` datetime(3);--> statement-breakpoint
ALTER TABLE `users` ADD `suspension_reason` varchar(500);--> statement-breakpoint
ALTER TABLE `user_moderation_actions` ADD CONSTRAINT `user_moderation_actions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_moderation_actions` ADD CONSTRAINT `user_moderation_actions_admin_id_users_id_fk` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `user_moderation_actions_user_idx` ON `user_moderation_actions` (`user_id`,`created_at`);