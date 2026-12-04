ALTER TABLE `users` ADD `has_password` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `google_sub` varchar(255);--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_google_sub_uq` UNIQUE(`google_sub`);