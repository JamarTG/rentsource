import { BRAND } from './brand.js';
import { PRICE_PERIOD_LABELS, type PricePeriod } from './constants/listings.js';
import { formatJMD } from './money.js';

/**
 * Search-engine addresses and wording, shared by the server (which writes each page's <head>
 * for Google and link previews) and the app (which keeps the tab title in step). Keeping both
 * on one definition means Google never sees two different titles for the same page.
 */

/**
 * The clean address for a category and/or parish. These are the pages people land on from
 * Google ("generators for rent in st catherine"), so category and parish live in the path:
 *   /rent/generators/st-catherine · /rent/generators · /rent/in/st-catherine · /
 */
export function searchPath(category?: string | null, parish?: string | null): string {
  if (category && parish) return `/rent/${category}/${parish}`;
  if (category) return `/rent/${category}`;
  if (parish) return `/rent/in/${parish}`;
  return '/';
}

/** "Jamaica" or "St. Catherine, Jamaica". */
export function placeName(parishName?: string | null): string {
  return parishName ? `${parishName}, Jamaica` : 'Jamaica';
}

/** Adds the brand once, at the end. */
export function withBrand(title: string): string {
  return `${title} | ${BRAND.name}`;
}

export const HOME_TITLE = withBrand('Rent tools, sound systems & event gear in Jamaica');

/** "Generators for rent in St. Catherine, Jamaica | RentSource" */
export function searchPageTitle(categoryName?: string | null, parishName?: string | null): string {
  if (!categoryName && !parishName) return HOME_TITLE;
  const what = categoryName ?? 'Items';
  return withBrand(`${what} for rent in ${placeName(parishName)}`);
}

/** Meta description for a category / parish page. */
export function searchPageDescription(
  categoryName: string | null | undefined,
  parishName: string | null | undefined,
  total: number,
): string {
  const what = categoryName
    ? categoryName.toLowerCase()
    : 'tools, sound systems, event gear and more';
  const count =
    total > 0 ? `${total.toLocaleString('en-JM')} ${total === 1 ? 'listing' : 'listings'}. ` : '';
  return (
    `Rent ${what} in ${placeName(parishName)} from local owners on ${BRAND.name}. ${count}` +
    'Compare prices in J$, message owners directly, pick up or get it delivered.'
  );
}

/** "Honda 6500W Generator for rent in St. Catherine – J$4,500 per day | RentSource" */
export function listingPageTitle(listing: {
  title: string;
  priceCents: number;
  pricePeriod: PricePeriod;
  parish: { name: string };
}): string {
  return withBrand(
    `${listing.title} for rent in ${listing.parish.name} – ${formatJMD(listing.priceCents)} ${PRICE_PERIOD_LABELS[listing.pricePeriod]}`,
  );
}

/** Up to `max` characters, cut at a word boundary, with an ellipsis when shortened. */
export function clip(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6));
  return `${atWord.replace(/[\s,.;:–-]+$/, '')}…`;
}

export function listingPageDescription(listing: {
  priceCents: number;
  pricePeriod: PricePeriod;
  parish: { name: string };
  description: string;
}): string {
  return clip(
    `For rent in ${placeName(listing.parish.name)}: ${formatJMD(listing.priceCents)} ${PRICE_PERIOD_LABELS[listing.pricePeriod]}. ${listing.description}`,
  );
}
