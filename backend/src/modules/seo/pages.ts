import {
  AVAILABILITY_LABELS,
  BRAND,
  HOME_TITLE,
  PRICE_PERIOD_LABELS,
  clip,
  deliveryLabel,
  formatJMD,
  formatLongDay,
  listingPageDescription,
  listingPageTitle,
  placeName,
  searchPageDescription,
  searchPageTitle,
  searchPath,
  timeAgo,
  withBrand,
  type Category,
  type ListingDetail,
  type ListingSummary,
  type Parish,
  type PricePeriod,
} from '@rentsource/shared';
import {
  findFormerListing,
  getListingDetail,
  searchListings,
  similarListings,
} from '../listings/listings.public.js';
import { comboKey, findCategory, getInventory, type Inventory } from './inventory.js';
import { absoluteUrl, escapeHtml as e, type PageMeta } from './template.js';

/*
 * The pages search engines see. Each builds the same information the app shows (Google
 * treats a different version for crawlers as cloaking), as plain, link-rich HTML.
 * Tailwind picks up the class names here (see @source in the website's index.css).
 */

const NOINDEX = 'noindex, follow';

// ---- Small HTML helpers ------------------------------------------------------------------

const link = (href: string, text: string, className = 'underline') =>
  `<a href="${e(href)}" class="${className}">${e(text)}</a>`;

function wrap(inner: string): string {
  return `<main class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">${inner}</main>`;
}

interface Crumb {
  name: string;
  path: string;
}

function breadcrumbHtml(crumbs: Crumb[]): string {
  const parts = crumbs.map((c, i) =>
    i === crumbs.length - 1 ? `<span>${e(c.name)}</span>` : link(c.path, c.name, 'hover:underline'),
  );
  return `<nav aria-label="Breadcrumb" class="mb-4 text-sm text-subtle">${parts.join(' / ')}</nav>`;
}

function breadcrumbLd(crumbs: Crumb[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

function price(listing: { priceCents: number; pricePeriod: PricePeriod }): string {
  return `${formatJMD(listing.priceCents)} ${PRICE_PERIOD_LABELS[listing.pricePeriod]}`;
}

function cardsHtml(items: ListingSummary[]): string {
  if (items.length === 0) return '';
  const cards = items.map((item) => {
    const photo = item.photo
      ? `<img src="${e(item.photo.thumbUrl)}" alt="${e(item.title)}" width="${item.photo.width}" height="${item.photo.height}" loading="lazy" class="aspect-[4/3] w-full rounded-xl object-cover" />`
      : '';
    return `<li><a href="/listings/${e(item.slug)}" class="block">${photo}<h3 class="mt-2 font-semibold">${e(item.title)}</h3><p class="text-sm">${e(price(item))} · ${e(item.parish.name)}</p></a></li>`;
  });
  return `<ul class="grid grid-cols-2 gap-4 lg:grid-cols-4">${cards.join('')}</ul>`;
}

function linkListHtml(heading: string, links: { path: string; text: string }[]): string {
  if (links.length === 0) return '';
  const items = links.map((l) => `<li>${link(l.path, l.text)}</li>`).join('');
  return `<section class="mt-8"><h2 class="mb-2 font-bold">${e(heading)}</h2><ul class="flex flex-wrap gap-x-4 gap-y-1 text-sm">${items}</ul></section>`;
}

const ORGANIZATION_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: BRAND.name,
  url: absoluteUrl('/'),
  logo: absoluteUrl('/apple-touch-icon.png'),
  description: BRAND.description,
  areaServed: { '@type': 'Country', name: 'Jamaica' },
};

const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: BRAND.name,
  url: absoluteUrl('/'),
  inLanguage: 'en-JM',
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: absoluteUrl('/?q={search_term_string}') },
    'query-input': 'required name=search_term_string',
  },
};

// ---- Not found -------------------------------------------------------------------------

export function notFoundPage(
  heading = "This page doesn't exist",
  text = 'The address may be mistyped, or the page has moved.',
): PageMeta {
  return {
    status: 404,
    title: withBrand(heading),
    description: text,
    canonical: null,
    robots: 'noindex',
    body: wrap(
      `<h1 class="text-2xl font-bold">${e(heading)}</h1><p class="mt-2 text-subtle">${e(text)}</p><p class="mt-4">${link('/', 'Browse items for rent in Jamaica')}</p>`,
    ),
  };
}

// ---- Search / landing pages ------------------------------------------------------------

export interface SearchPageInput {
  category?: string;
  parish?: string;
  page: number;
  /** Searches and extra filters are for visitors, not Google: indexed only in their clean form. */
  filtered: boolean;
}

/** Parish pages, category pages and their combinations: the site's main ways in from Google. */
export async function searchPage(input: SearchPageInput): Promise<PageMeta> {
  const inventory = await getInventory();
  const found = input.category ? findCategory(inventory, input.category) : null;
  const parish = input.parish ? inventory.parishes.find((p) => p.slug === input.parish) : undefined;
  if ((input.category && !found) || (input.parish && !parish)) return notFoundPage();

  const category = found?.category ?? null;
  const results = await searchListings({
    category: category?.slug,
    parish: parish?.slug,
    page: input.page,
  });
  const path = searchPath(category?.slug, parish?.slug);
  const isHome = path === '/';
  const pageSuffix = input.page > 1 ? ` – page ${input.page}` : '';
  const title = (isHome ? HOME_TITLE : searchPageTitle(category?.name, parish?.name)).replace(
    ` | ${BRAND.name}`,
    `${pageSuffix} | ${BRAND.name}`,
  );
  const empty = results.items.length === 0;
  const indexable = !input.filtered && !empty;

  const crumbs: Crumb[] = [{ name: 'Jamaica', path: '/' }];
  if (parish) crumbs.push({ name: parish.name, path: searchPath(null, parish.slug) });
  if (found?.parent)
    crumbs.push({ name: found.parent.name, path: searchPath(found.parent.slug, parish?.slug) });
  if (category) crumbs.push({ name: category.name, path });

  const heading = isHome
    ? 'Rent tools, sound systems & event gear in Jamaica'
    : `${category?.name ?? 'Items'} for rent in ${placeName(parish?.name)}`;
  const description = searchPageDescription(category?.name, parish?.name, results.total);

  const pagination: string[] = [];
  if (input.page > 1) {
    const prev = input.page - 1;
    pagination.push(link(prev === 1 ? path : `${path}?page=${prev}`, 'Previous page'));
  }
  if (input.page < results.totalPages)
    pagination.push(link(`${path}?page=${input.page + 1}`, 'Next page'));

  const body = wrap(
    [
      crumbs.length > 1 ? breadcrumbHtml(crumbs) : '',
      `<h1 class="text-2xl font-bold">${e(heading)}</h1>`,
      `<p class="mt-2 max-w-3xl text-subtle">${e(category?.description ? `${category.description}. ${description}` : description)}</p>`,
      `<p class="mt-2 text-sm">${results.total.toLocaleString('en-JM')} ${results.total === 1 ? 'listing' : 'listings'}</p>`,
      `<div class="mt-6">${empty ? `<p>Nothing listed here yet. ${link('/my/listings/new', 'List an item for free')}.</p>` : cardsHtml(results.items)}</div>`,
      pagination.length ? `<nav class="mt-6 flex gap-4">${pagination.join('')}</nav>` : '',
      relatedLinks(inventory, category, found?.parent ?? null, parish ?? null),
    ].join(''),
  );

  const jsonLd: object[] = [];
  if (isHome) jsonLd.push(ORGANIZATION_LD, WEBSITE_LD);
  if (crumbs.length > 1) jsonLd.push(breadcrumbLd(crumbs));
  if (!empty)
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: heading,
      numberOfItems: results.total,
      itemListElement: results.items.map((item, i) => ({
        '@type': 'ListItem',
        position: (input.page - 1) * results.pageSize + i + 1,
        url: absoluteUrl(`/listings/${item.slug}`),
        name: item.title,
      })),
    });

  return {
    status: 200,
    title,
    description,
    canonical: indexable ? (input.page > 1 ? `${path}?page=${input.page}` : path) : null,
    robots: indexable ? undefined : NOINDEX,
    image: results.items[0]?.photo
      ? {
          url: results.items[0].photo.url,
          width: results.items[0].photo.width,
          height: results.items[0].photo.height,
          alt: heading,
        }
      : undefined,
    jsonLd,
    body,
  };
}

/**
 * Links to neighbouring pages that have listings: subcategories, the same category in other
 * parishes, other categories in this parish. Every new listing adds to this web of links.
 */
function relatedLinks(
  inventory: Inventory,
  category: Category | null,
  parent: Category | null,
  parish: Parish | null,
): string {
  const count = (c?: string | null, p?: string | null) => inventory.counts.get(comboKey(c, p)) ?? 0;
  const label = (name: string, n: number) => `${name} (${n.toLocaleString('en-JM')})`;
  const sections: string[] = [];

  // Narrower: subcategories of this category, or every category when none is chosen.
  const narrower = category
    ? category.children
    : inventory.categories.flatMap((c) => [c, ...c.children]);
  sections.push(
    linkListHtml(
      category
        ? `Types of ${category.name.toLowerCase()}`
        : `Browse by category${parish ? ` in ${parish.name}` : ''}`,
      narrower
        .filter((c) => count(c.slug, parish?.slug) > 0)
        .map((c) => ({
          path: searchPath(c.slug, parish?.slug),
          text: label(c.name, count(c.slug, parish?.slug)),
        })),
    ),
  );

  // Same category, other parishes.
  sections.push(
    linkListHtml(
      `${category?.name ?? 'Items'} for rent by parish`,
      inventory.parishes
        .filter((p) => p.slug !== parish?.slug && count(category?.slug, p.slug) > 0)
        .map((p) => ({
          path: searchPath(category?.slug, p.slug),
          text: label(p.name, count(category?.slug, p.slug)),
        })),
    ),
  );

  // Wider: the parent category, and everything in this parish.
  const wider: { path: string; text: string }[] = [];
  if (parent)
    wider.push({
      path: searchPath(parent.slug, parish?.slug),
      text: `All ${parent.name.toLowerCase()}`,
    });
  if (category && parish) {
    wider.push({ path: searchPath(category.slug), text: `${category.name} in all of Jamaica` });
    wider.push({
      path: searchPath(null, parish.slug),
      text: `Everything for rent in ${parish.name}`,
    });
  }
  sections.push(linkListHtml('See also', wider));
  return sections.join('');
}

// ---- Listing page ----------------------------------------------------------------------

const UNIT_CODES: Partial<Record<PricePeriod, string>> = {
  hour: 'HUR',
  day: 'DAY',
  week: 'WEE',
  month: 'MON',
};

const SCHEMA_AVAILABILITY: Record<ListingDetail['availabilityStatus'], string> = {
  available: 'https://schema.org/InStock',
  check_with_owner: 'https://schema.org/LimitedAvailability',
  unavailable: 'https://schema.org/OutOfStock',
};

function listingLd(listing: ListingDetail, url: string): object {
  const amount = listing.priceCents / 100;
  const unitCode = UNIT_CODES[listing.pricePeriod];
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: clip(listing.description, 5000),
    url,
    sku: String(listing.id),
    image: listing.photos.map((p) => absoluteUrl(p.url)),
    category: [listing.category.parent?.name, listing.category.name].filter(Boolean).join(' > '),
    offers: {
      '@type': 'Offer',
      url,
      price: amount,
      priceCurrency: 'JMD',
      // A quiet owner's item may be gone: don't promise it's in stock.
      availability: listing.ownerInactiveSince
        ? 'https://schema.org/LimitedAvailability'
        : SCHEMA_AVAILABILITY[listing.availabilityStatus],
      ...(listing.availableFrom ? { availabilityStarts: listing.availableFrom } : {}),
      // A rental, not a sale.
      businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: amount,
        priceCurrency: 'JMD',
        unitText: PRICE_PERIOD_LABELS[listing.pricePeriod],
        ...(unitCode
          ? { unitCode, referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode } }
          : {}),
      },
      areaServed: { '@type': 'AdministrativeArea', name: placeName(listing.parish.name) },
      availableAtOrFrom: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressRegion: listing.parish.name,
          addressCountry: 'JM',
        },
      },
      seller: listing.owner.verifiedBusiness
        ? { '@type': 'Organization', name: listing.owner.verifiedBusiness }
        : { '@type': 'Person', name: listing.owner.displayName },
    },
  };
}

export async function listingPage(slug: string): Promise<PageMeta> {
  const result = await getListingDetail(slug, undefined);
  if (!result) {
    const former = await findFormerListing(slug);
    if (!former) return notFoundPage();
    return goneListingPage(former.title, await similarListings(former, 8));
  }
  const { detail: listing } = result;
  const similar = await similarListings(result.listing);
  const path = `/listings/${listing.slug}`;
  const { category, parish } = listing;

  const crumbs: Crumb[] = [{ name: 'Jamaica', path: '/' }];
  if (category.parent)
    crumbs.push({ name: category.parent.name, path: searchPath(category.parent.slug) });
  crumbs.push({ name: category.name, path: searchPath(category.slug) });
  crumbs.push({
    name: `${category.name} in ${parish.name}`,
    path: searchPath(category.slug, parish.slug),
  });
  crumbs.push({ name: listing.title, path });

  const photos = listing.photos
    .map(
      (p, i) =>
        `<img src="${e(p.url)}" alt="${e(i === 0 ? listing.title : `${listing.title} – photo ${i + 1}`)}" width="${p.width}" height="${p.height}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} class="w-full rounded-xl object-cover" />`,
    )
    .join('');
  const handover = [
    listing.pickupAvailable ? 'Pick up / meet up' : null,
    listing.deliveryAvailable ? deliveryLabel(listing.deliveryFeeCents) : null,
  ].filter(Boolean);
  const owner = listing.owner.verifiedBusiness ?? listing.owner.displayName;
  const paragraphs = (text: string) =>
    text
      .split(/\n{2,}|\r?\n/)
      .filter((line) => line.trim())
      .map((line) => `<p class="mt-2">${e(line)}</p>`)
      .join('');

  const body = wrap(
    [
      breadcrumbHtml(crumbs),
      `<article class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">`,
      `<div class="grid gap-3">${photos}</div>`,
      `<div>`,
      `<h1 class="text-xl font-bold">${e(listing.title)}</h1>`,
      `<p class="mt-3 text-2xl font-bold">${e(price(listing))}</p>`,
      `<p class="mt-3 text-sm">${e(placeName(parish.name))} · ${e(listing.availableFrom ? `Available from ${formatLongDay(listing.availableFrom)}` : AVAILABILITY_LABELS[listing.availabilityStatus])}</p>`,
      listing.ownerInactiveSince
        ? `<p class="mt-1 text-sm font-semibold">May no longer be available · owner last active ${e(timeAgo(listing.ownerInactiveSince))}</p>`
        : '',
      handover.length ? `<p class="mt-1 text-sm">${e(handover.join(' · '))}</p>` : '',
      `<section class="mt-6"><h2 class="font-bold">About this item</h2>${paragraphs(listing.description)}</section>`,
      listing.conditions
        ? `<section class="mt-6"><h2 class="font-bold">Rental conditions</h2>${paragraphs(listing.conditions)}</section>`
        : '',
      `<p class="mt-6 text-sm">Listed by ${e(owner)} on ${e(BRAND.name)}. ${link(`/login`, 'Sign in')} to message the owner.</p>`,
      `</div></article>`,
      similar.length
        ? `<section class="mt-10"><h2 class="mb-4 text-lg font-bold">Similar items for rent</h2>${cardsHtml(similar)}</section>`
        : '',
      linkListHtml('More like this', [
        {
          path: searchPath(category.slug, parish.slug),
          text: `${category.name} for rent in ${parish.name}`,
        },
        { path: searchPath(category.slug), text: `${category.name} for rent in Jamaica` },
        { path: searchPath(null, parish.slug), text: `Everything for rent in ${parish.name}` },
      ]),
    ].join(''),
  );

  const url = absoluteUrl(path);
  const cover = listing.photos[0];
  return {
    status: 200,
    title: listingPageTitle(listing),
    description: listingPageDescription(listing),
    canonical: path,
    type: 'product',
    image: cover
      ? { url: cover.url, width: cover.width, height: cover.height, alt: listing.title }
      : undefined,
    jsonLd: [listingLd(listing, url), breadcrumbLd(crumbs)],
    body,
  };
}

/**
 * A listing that was live once but isn't now: 410 (gone for good) so Google drops it, while
 * visitors from old links and shares get similar items instead of a dead end.
 */
function goneListingPage(title: string, similar: ListingSummary[]): PageMeta {
  const heading = 'This listing is no longer available';
  return {
    status: 410,
    title: withBrand(`${title} – no longer available`),
    description:
      'It may have been rented out or removed by the owner. See similar items for rent in Jamaica.',
    canonical: null,
    robots: 'noindex, follow',
    body: wrap(
      `<h1 class="text-2xl font-bold">${e(heading)}</h1><p class="mt-2 text-subtle">“${e(title)}” may have been rented out or removed by the owner.</p>` +
        (similar.length
          ? `<section class="mt-8"><h2 class="mb-4 text-lg font-bold">Similar items for rent</h2>${cardsHtml(similar)}</section>`
          : '') +
        `<p class="mt-6">${link('/', 'Browse items for rent in Jamaica')}</p>`,
    ),
  };
}

// ---- Fixed pages -----------------------------------------------------------------------

export function simplePage(
  path: string,
  heading: string,
  description: string,
  options: { index: boolean },
): PageMeta {
  return {
    status: 200,
    title: withBrand(heading),
    description,
    canonical: options.index ? path : null,
    robots: options.index ? undefined : NOINDEX,
    body: wrap(
      `<h1 class="text-2xl font-bold">${e(heading)}</h1><p class="mt-2 text-subtle">${e(description)}</p>`,
    ),
  };
}
