UPDATE `categories` SET `is_active` = true, `description` = 'Cars, vans, motorcycles and trailers' WHERE `slug` = 'vehicles';--> statement-breakpoint
UPDATE `categories` SET `sort_order` = 11 WHERE `slug` = 'other' AND `parent_id` IS NULL;
