CREATE TABLE `staff_actions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`admin_id` bigint unsigned,
	`action` varchar(40) NOT NULL,
	`summary` varchar(300) NOT NULL,
	`link` varchar(200),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `staff_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `staff_actions` ADD CONSTRAINT `staff_actions_admin_id_users_id_fk` FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `staff_actions_created_idx` ON `staff_actions` (`created_at`);