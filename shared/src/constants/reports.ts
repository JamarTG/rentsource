export const REPORT_REASONS = [
  'scam',
  'prohibited',
  'misleading',
  'unavailable',
  'offensive',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  scam: 'Looks like a scam',
  prohibited: "Something that shouldn't be rented here",
  misleading: 'Wrong or misleading details',
  unavailable: 'Owner never replies / not really available',
  offensive: 'Offensive photos or text',
  other: 'Something else',
};

export const REPORTS_TO_HIDE = 3;

export const CONVERSATION_REPORT_REASONS = [
  'scam',
  'harassment',
  'offensive',
  'spam',
  'other',
] as const;
export type ConversationReportReason = (typeof CONVERSATION_REPORT_REASONS)[number];

export const CONVERSATION_REPORT_REASON_LABELS: Record<ConversationReportReason, string> = {
  scam: 'Scam or asking for money up front',
  harassment: 'Harassing or threatening me',
  offensive: 'Offensive or inappropriate messages',
  spam: 'Spam or advertising',
  other: 'Something else',
};

/** How many of the latest messages are copied into a conversation report as evidence. */
export const CONVERSATION_REPORT_TRANSCRIPT_LIMIT = 100;
