import { describe, expect, it } from 'vitest';
import { dollarsToCents, formatJMD } from './money.js';

describe('formatJMD', () => {
  it('formats whole and fractional amounts', () => {
    expect(formatJMD(150000)).toBe('J$1,500');
    expect(formatJMD(150050)).toBe('J$1,500.50');
    expect(formatJMD(0)).toBe('J$0');
  });

  it('rejects non-integer cents', () => {
    expect(() => formatJMD(1.5)).toThrow();
  });
});

describe('dollarsToCents', () => {
  it('parses common inputs', () => {
    expect(dollarsToCents('1,500')).toBe(150000);
    expect(dollarsToCents('J$1500.5')).toBe(150050);
    expect(dollarsToCents('$20.05')).toBe(2005);
  });

  it('rejects invalid input', () => {
    expect(dollarsToCents('abc')).toBeNull();
    expect(dollarsToCents('-5')).toBeNull();
    expect(dollarsToCents('1.234')).toBeNull();
  });
});
