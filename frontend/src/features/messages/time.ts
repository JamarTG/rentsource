const ZONE = 'America/Jamaica';

const dayKey = (iso: string | Date) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONE });

export function sameDay(a: string, b: string): boolean {
  return dayKey(a) === dayKey(b);
}

export function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-JM', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: ZONE,
  });
}

function relativeDay(iso: string): 'today' | 'yesterday' | null {
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const key = dayKey(iso);
  if (key === today) return 'today';
  if (key === yesterday) return 'yesterday';
  return null;
}

export function dayLabel(iso: string): string {
  const relative = relativeDay(iso);
  if (relative === 'today') return 'Today';
  if (relative === 'yesterday') return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-JM', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: ZONE,
  });
}

export function listTime(iso: string): string {
  const relative = relativeDay(iso);
  if (relative === 'today') return timeOfDay(iso);
  if (relative === 'yesterday') return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-JM', {
    day: 'numeric',
    month: 'short',
    timeZone: ZONE,
  });
}
