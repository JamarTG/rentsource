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
