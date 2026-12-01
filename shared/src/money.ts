/**
 * All money is stored and transmitted as integer cents (JMD) to avoid
 * floating-point rounding errors. Convert only at the edges (forms, display).
 */
export const CURRENCY = 'JMD' as const;

const wholeFormatter = new Intl.NumberFormat('en-JM', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const centsFormatter = new Intl.NumberFormat('en-JM', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats cents as Jamaican dollars, e.g. 150000 -> "J$1,500", 150050 -> "J$1,500.50". */
export function formatJMD(cents: number): string {
  if (!Number.isInteger(cents)) throw new TypeError('formatJMD expects integer cents');
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const formatter = abs % 100 === 0 ? wholeFormatter : centsFormatter;
  return `${sign}J$${formatter.format(abs / 100)}`;
}

/** Parses a user-entered dollar amount (e.g. "1,500.50") into integer cents. Returns null if invalid. */
export function dollarsToCents(input: string | number): number | null {
  const text = String(input).replace(/[,\s]/g, '').replace(/^J?\$/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole = '0', fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
