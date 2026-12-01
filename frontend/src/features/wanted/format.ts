import {
  formatDayRange,
  formatJMD,
  PRICE_PERIOD_LABELS,
  type WantedPost,
} from '@rentsource/shared';

export function wantedBudget(post: WantedPost): string | null {
  if (!post.budgetCents) return null;
  return `${formatJMD(post.budgetCents)}${post.budgetPeriod ? ` ${PRICE_PERIOD_LABELS[post.budgetPeriod]}` : ''}`;
}

export function wantedWhen(post: WantedPost): string | null {
  return post.neededFrom ? formatDayRange(post.neededFrom, post.neededUntil) : null;
}
