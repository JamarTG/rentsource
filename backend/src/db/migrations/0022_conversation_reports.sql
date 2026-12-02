CREATE TABLE `conversation_reports` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`conversation_id` bigint unsigned,
	`reporter_id` bigint unsigned NOT NULL,
	`reported_user_id` bigint unsigned NOT NULL,
	`reason` enum('scam','harassment','offensive','spam','other') NOT NULL,
	`details` varchar(500),
	`subject` varchar(160),
	`transcript` json NOT NULL,
	`resolved_at` datetime(3),
	`resolved_by` bigint unsigned,
	`resolution` enum('dismissed','actioned'),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `conversation_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `conversation_reports` ADD CONSTRAINT `conversation_reports_conversation_id_conversations_id_fk` FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversation_reports` ADD CONSTRAINT `conversation_reports_reporter_id_users_id_fk` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversation_reports` ADD CONSTRAINT `conversation_reports_reported_user_id_users_id_fk` FOREIGN KEY (`reported_user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `conversation_reports` ADD CONSTRAINT `conversation_reports_resolved_by_users_id_fk` FOREIGN KEY (`resolved_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `conversation_reports_open_idx` ON `conversation_reports` (`resolved_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `conversation_reports_conversation_idx` ON `conversation_reports` (`conversation_id`,`reporter_id`);--> statement-breakpoint
CREATE INDEX `conversation_reports_reported_idx` ON `conversation_reports` (`reported_user_id`);