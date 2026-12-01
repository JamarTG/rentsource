export const FULFILMENT_OPTIONS = ['pickup', 'delivery', 'either'] as const;
export type Fulfilment = (typeof FULFILMENT_OPTIONS)[number];

export const FULFILMENT_LABELS: Record<Fulfilment, string> = {
  pickup: "I'll pick it up / meet up",
  delivery: 'Please deliver it',
  either: 'Either works',
};

/**
 * Owner-side progress on a request. Renters see a simpler wording (see SENT_STATUS_LABELS).
 * new: not yet handled · replied: owner has responded · closed: done or declined.
 */
export const ENQUIRY_STATUSES = ['new', 'replied', 'closed'] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: 'New',
  replied: 'Replied',
  closed: 'Closed',
};

export const SENT_STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: 'Awaiting reply',
  replied: 'Owner replied',
  closed: 'Closed',
};

export const ENQUIRY_MESSAGE_MIN = 10;
export const ENQUIRY_MESSAGE_MAX = 2000;
/** Requests can be made up to a year ahead, for at most a year. */
export const ENQUIRY_MAX_DAYS_AHEAD = 365;
