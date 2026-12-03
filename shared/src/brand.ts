export const BRAND = {
  name: 'RentSource',
  /** The site's address. */
  domain: 'rentsourceja.com',
  tagline: 'Need it? Rent it.',
  description: "Jamaica's #1 peer-to-peer rental marketplace.",
} as const;

/**
 * Details the legal pages depend on. Change `contactEmail` to a real inbox you read before
 * launch, and bump `updated` whenever the terms or privacy policy change.
 */
export const LEGAL = {
  /** Where people send privacy, data and legal requests. */
  contactEmail: 'privacy@rentsourceja.com',
  /** Where people get help: shown in the footer, the terms and emails. */
  supportEmail: 'support@rentsourceja.com',
  /** The date shown as "Last updated" on both pages (YYYY-MM-DD). */
  updated: '2026-12-02',
  /** How long payment records are kept after an account is deleted (tax and accounting). */
  paymentRecordYears: 7,
} as const;
