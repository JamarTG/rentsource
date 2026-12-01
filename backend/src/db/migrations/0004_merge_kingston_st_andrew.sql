-- Combine Kingston and St. Andrew into one location, "Kingston & St. Andrew".
-- Listings in St. Andrew are moved to the combined location before St. Andrew is removed.
-- Safe on a fresh database (no rows match; the seed creates the combined location).
SET @kingston := (SELECT `id` FROM `parishes` WHERE `slug` = 'kingston');--> statement-breakpoint
SET @st_andrew := (SELECT `id` FROM `parishes` WHERE `slug` = 'st-andrew');--> statement-breakpoint
SET @keep := COALESCE(@kingston, @st_andrew);--> statement-breakpoint
SET @drop := IF(@kingston IS NULL, NULL, @st_andrew);--> statement-breakpoint
UPDATE `listings` SET `parish_id` = @keep WHERE @drop IS NOT NULL AND `parish_id` = @drop;--> statement-breakpoint
DELETE FROM `parishes` WHERE @drop IS NOT NULL AND `id` = @drop;--> statement-breakpoint
UPDATE `parishes` SET `slug` = 'kingston-st-andrew', `name` = 'Kingston & St. Andrew', `sort_order` = 0 WHERE `id` = @keep;
