ALTER TABLE `messages` MODIFY COLUMN `kind` enum('text','request','photo') NOT NULL DEFAULT 'text';--> statement-breakpoint
ALTER TABLE `messages` ADD `photo_key` varchar(80);--> statement-breakpoint
ALTER TABLE `messages` ADD `photo_width` int;--> statement-breakpoint
ALTER TABLE `messages` ADD `photo_height` int;