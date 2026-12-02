ALTER TABLE `enquiries` ADD `owner_responded_at` datetime(3);--> statement-breakpoint
CREATE INDEX `enquiries_owner_response_idx` ON `enquiries` (`owner_id`,`created_at`,`owner_responded_at`);--> statement-breakpoint
-- Backfill: the owner's first chat message after each request.
UPDATE `enquiries` e
SET e.`owner_responded_at` = (
  SELECT MIN(m.`created_at`)
  FROM `conversations` c
  JOIN `messages` m ON m.`conversation_id` = c.`id`
  WHERE c.`listing_id` = e.`listing_id`
    AND c.`renter_id` = e.`renter_id`
    AND m.`sender_id` = e.`owner_id`
    AND m.`created_at` >= e.`created_at`
);--> statement-breakpoint
-- Requests the owner moved on without chatting (e.g. replied by phone): best guess is the last update.
UPDATE `enquiries`
SET `owner_responded_at` = `updated_at`
WHERE `owner_responded_at` IS NULL AND `status` <> 'new';
