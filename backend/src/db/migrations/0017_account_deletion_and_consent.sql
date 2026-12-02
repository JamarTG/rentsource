ALTER TABLE `users` MODIFY COLUMN `status` enum('active','suspended','deleted') NOT NULL DEFAULT 'active';--> statement-breakpoint
ALTER TABLE `users` ADD `terms_accepted_at` datetime(3);--> statement-breakpoint
ALTER TABLE `users` ADD `deleted_at` datetime(3);