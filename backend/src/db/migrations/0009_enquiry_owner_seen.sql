ALTER TABLE `enquiries` ADD `owner_seen_at` datetime(3);--> statement-breakpoint
UPDATE `enquiries` SET `owner_seen_at` = `updated_at` WHERE `status` <> 'new';