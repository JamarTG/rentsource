import { formatJMD, type PricePeriod } from '@rentsource/shared';

/** "J$4,500" and "/ day", kept separate so cards can style them differently. */
export function priceParts(priceCents: number, period: PricePeriod) {
  return { amount: formatJMD(priceCents), period: `/ ${period}` };
}

export function locationLabel(area: string | null, parishName: string): string {
  return area ? `${area}, ${parishName}` : parishName;
}
