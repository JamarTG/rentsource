/** Jamaica is UTC-5 all year (no daylight saving). Dates are stored in UTC and shown in local time. */
export const JAMAICA_TIME_ZONE = 'America/Jamaica';

const dateFormatter = new Intl.DateTimeFormat('en-JM', {
  timeZone: JAMAICA_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "30 Nov 2026" */
export function formatDate(value: string | Date): string {
  return dateFormatter.format(typeof value === 'string' ? new Date(value) : value);
}

/** "today", "yesterday", "5 days ago", or a date for anything older than a month. */
export function formatRelativeDays(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 31) return `${days} days ago`;
  return `on ${formatDate(date)}`;
}

/** "just now", "5 hours ago", "3 days ago", "2 weeks ago", "8 months ago", "2 years ago". */
export function timeAgo(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (minutes < 60) return 'just now';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return plural(hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 14) return plural(days, 'day');
  if (days < 60) return plural(Math.floor(days / 7), 'week');
  if (days < 365) return plural(Math.floor(days / 30), 'month');
  return plural(Math.floor(days / 365), 'year');
}

const longDayFormatter = new Intl.DateTimeFormat('en-JM', {
  timeZone: 'UTC',
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

/** A calendar date ("2027-04-06") as "Tuesday, April 6". */
export function formatLongDay(day: string): string {
  return longDayFormatter.format(new Date(`${day}T00:00:00Z`));
}

const shortDayFormatter = new Intl.DateTimeFormat('en-JM', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
});

/** A calendar date ("2027-04-06") as "6 Apr". */
export function formatShortDay(day: string): string {
  return shortDayFormatter.format(new Date(`${day}T00:00:00Z`));
}

const dayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: JAMAICA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in Jamaica as "YYYY-MM-DD" (calendar dates like rental days have no time zone). */
export function jamaicaToday(now: Date = new Date()): string {
  return dayKeyFormatter.format(now);
}

/** Adds whole days to a "YYYY-MM-DD" date. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const dayFormatter = new Intl.DateTimeFormat('en-JM', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "2026-12-05" -> "Sat, 5 Dec 2026". */
export function formatDay(day: string): string {
  return dayFormatter.format(new Date(`${day}T00:00:00Z`));
}

/** "Sat, 5 Dec 2026" or "Sat, 5 Dec 2026 – Mon, 7 Dec 2026". */
export function formatDayRange(start: string, end: string | null): string {
  return end && end !== start ? `${formatDay(start)} – ${formatDay(end)}` : formatDay(start);
}
