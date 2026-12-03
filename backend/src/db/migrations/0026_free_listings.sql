-- Listing is free now. Listings approved but waiting for payment go live for 60 days
-- (the default LISTING_DAYS), and paid "listing period" packages stop being offered.
UPDATE `listings`
SET `status` = 'active',
    `activated_at` = COALESCE(`activated_at`, CURRENT_TIMESTAMP(3)),
    `expires_at` = DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 60 DAY),
    `expiry_reminder_sent_at` = NULL
WHERE `status` = 'pending_payment';--> statement-breakpoint
UPDATE `listing_packages` SET `is_active` = false WHERE `kind` = 'listing';
