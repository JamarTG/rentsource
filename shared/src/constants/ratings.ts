export const RATING_COMMENT_MAX = 500;

export const RATING_REPORT_REASONS = ['fake', 'offensive', 'personal', 'other'] as const;
export type RatingReportReason = (typeof RATING_REPORT_REASONS)[number];

export const RATING_REPORT_REASON_LABELS: Record<RatingReportReason, string> = {
  fake: "Fake, or they didn't rent it",
  offensive: 'Offensive or abusive',
  personal: "Shares someone's personal details",
  other: 'Something else',
};
