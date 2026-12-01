import { describe, expect, it } from 'vitest';
import { addDays, formatDayRange, jamaicaToday } from './dates.js';

describe('jamaicaToday', () => {
  it('uses Jamaica time (UTC-5), not UTC', () => {
    // 03:00 UTC on 1 Dec is still 22:00 on 30 Nov in Jamaica.
    expect(jamaicaToday(new Date('2026-12-01T03:00:00Z'))).toBe('2026-11-30');
    expect(jamaicaToday(new Date('2026-12-01T06:00:00Z'))).toBe('2026-12-01');
  });
});

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('formatDayRange', () => {
  it('shows a single day or a range', () => {
    expect(formatDayRange('2026-12-05', null)).toMatch(/5 Dec 2026/);
    expect(formatDayRange('2026-12-05', '2026-12-05')).not.toContain('–');
    expect(formatDayRange('2026-12-05', '2026-12-07')).toMatch(/5 Dec 2026 – .*7 Dec 2026/);
  });
});
