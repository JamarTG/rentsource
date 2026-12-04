ALTER TABLE `auth_tokens` MODIFY COLUMN `type` enum('verify_email','reset_password','keep_active') NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `last_active_at` datetime(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `stale_reminder_sent_at` datetime(3);--> statement-breakpoint
-- Listings no longer end after a fixed number of days: no end date for live or paused ones, and
-- listings that only ended because time ran out go live again.
UPDATE `listings` SET `status` = 'active', `expires_at` = NULL WHERE `status` = 'expired' AND `activated_at` IS NOT NULL;--> statement-breakpoint
UPDATE `listings` SET `expires_at` = NULL WHERE `status` IN ('active', 'paused');
