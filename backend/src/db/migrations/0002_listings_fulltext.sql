-- Full-text search indexes for listings (hand-written: drizzle-kit can't generate FULLTEXT for MySQL).
-- The title-only index lets title matches rank higher than description matches.
CREATE FULLTEXT INDEX `listings_title_ft` ON `listings` (`title`);--> statement-breakpoint
CREATE FULLTEXT INDEX `listings_search_ft` ON `listings` (`title`, `description`);
