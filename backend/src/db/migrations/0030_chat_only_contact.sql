-- Owners are reached through messages only. Keep any phone number they saved in their contact
-- settings as their private profile phone (if they didn't have one), then drop the settings.
UPDATE `users` u JOIN `owner_contact_settings` c ON c.`user_id` = u.`id` SET u.`phone` = c.`phone_number` WHERE u.`phone` IS NULL AND c.`phone_number` IS NOT NULL;--> statement-breakpoint
DROP TABLE `owner_contact_settings`;
