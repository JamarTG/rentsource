import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  app,
  createLiveListing,
  parishId,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function liveListing(overrides: Record<string, unknown> = {}) {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  return createLiveListing(owner, admin, overrides);
}

/** The JSON-LD blocks in a page, parsed. */
function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1]!),
  );
}

describe('listing pages', () => {
  it('have their own title, description, canonical, preview image and Product data', async () => {
    const { slug } = await liveListing();
    const res = await request(app).get(`/listings/${slug}`);

    expect(res.status).toBe(200);
    expect(res.type).toBe('text/html');
    expect(res.text).toContain(
      '<title>Honda 6500W Generator for rent in Kingston &amp; St. Andrew – J$4,500 per day | RentSource</title>',
    );
    expect(res.text).toMatch(/<meta name="description" content="For rent in Kingston/);
    expect(res.text).toContain(
      `<link rel="canonical" href="http://localhost:5173/listings/${slug}"`,
    );
    expect(res.text).toMatch(
      /<meta property="og:image" content="http:\/\/localhost:5173\/uploads\//,
    );
    expect(res.text).not.toContain('noindex');
    // Readable without JavaScript, with links to its landing pages.
    expect(res.text).toContain('<h1 class="text-xl font-bold">Honda 6500W Generator</h1>');
    expect(res.text).toContain('href="/rent/generators/kingston-st-andrew"');

    const product = jsonLd(res.text).find((d) => d['@type'] === 'Product') as {
      offers: { price: number; priceCurrency: string; availability: string };
    };
    expect(product.offers).toMatchObject({
      price: 4500,
      priceCurrency: 'JMD',
      availability: 'https://schema.org/InStock',
    });
    expect(jsonLd(res.text).some((d) => d['@type'] === 'BreadcrumbList')).toBe(true);
  });

  it('escape owner-written text so it cannot break out of the page', async () => {
    const { slug } = await liveListing({ title: 'Speaker </script><b>loud</b>' });
    const res = await request(app).get(`/listings/${slug}`);
    expect(res.text).not.toContain('<b>loud</b>');
    expect(() => jsonLd(res.text)).not.toThrow();
  });

  it('return a real 404 for unknown or hidden listings', async () => {
    const res = await request(app).get('/listings/no-such-thing-abc123');
    expect(res.status).toBe(404);
    expect(res.text).toContain('<meta name="robots" content="noindex"');
  });
});

describe('category and parish pages', () => {
  it('index pages that have listings, with the listing linked', async () => {
    const { slug } = await liveListing();
    const res = await request(app).get('/rent/generators/kingston-st-andrew');
    expect(res.status).toBe(200);
    expect(res.text).toContain(
      '<title>Generators for rent in Kingston &amp; St. Andrew, Jamaica | RentSource</title>',
    );
    expect(res.text).toContain(`href="/listings/${slug}"`);
    expect(res.text).not.toContain('noindex');
    expect(jsonLd(res.text).some((d) => d['@type'] === 'ItemList')).toBe(true);
  });

  it('keep empty pages out of the index', async () => {
    const res = await request(app).get('/rent/generators/portland');
    expect(res.status).toBe(200);
    expect(res.text).toContain('content="noindex, follow"');
  });

  it('keep searches and extra filters out of the index', async () => {
    await liveListing();
    const res = await request(app).get('/rent/generators?q=honda');
    expect(res.text).toContain('content="noindex, follow"');
    expect(res.text).not.toContain('rel="canonical"');
  });

  it('ignore tracking parameters', async () => {
    await liveListing();
    const res = await request(app).get('/rent/generators?utm_source=whatsapp');
    expect(res.text).not.toContain('noindex');
    expect(res.text).toContain('href="http://localhost:5173/rent/generators"');
  });

  it('404 for unknown categories and parishes', async () => {
    expect((await request(app).get('/rent/spaceships')).status).toBe(404);
    expect((await request(app).get('/rent/in/atlantis')).status).toBe(404);
  });

  it('move old ?category= addresses to the clean ones permanently', async () => {
    const res = await request(app).get('/?category=generators&parish=st-ann&sort=newest');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/rent/generators/st-ann?sort=newest');
  });

  it('home page carries Organization and WebSite data', async () => {
    const res = await request(app).get('/');
    const types = jsonLd(res.text).map((d) => d['@type']);
    expect(types).toEqual(expect.arrayContaining(['Organization', 'WebSite']));
  });
});

describe('other pages', () => {
  it('keep private and sign-in pages out of the index', async () => {
    for (const path of ['/my/listings', '/login', '/admin/users', '/wanted/12']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(200);
      expect(res.text, path).toContain('noindex');
    }
  });

  it('404 for unknown addresses but leave the API alone', async () => {
    expect((await request(app).get('/nope')).status).toBe(404);
    const api = await request(app).get('/api/nope');
    expect(api.type).toBe('application/json');
  });

  it('mark API answers noindex', async () => {
    const res = await request(app).get('/api/parishes');
    expect(res.headers['x-robots-tag']).toBe('noindex');
  });
});

describe('sitemap and robots.txt', () => {
  it('lists live listings with photos and only landing pages that have listings', async () => {
    const { slug } = await liveListing({ parishId: await parishId('st-ann') });
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.type).toBe('application/xml');
    expect(res.text).toContain(`<loc>http://localhost:5173/listings/${slug}</loc>`);
    expect(res.text).toMatch(/<image:loc>http:\/\/localhost:5173\/uploads\//);
    expect(res.text).toContain('<loc>http://localhost:5173/rent/generators/st-ann</loc>');
    expect(res.text).toContain('<loc>http://localhost:5173/rent/tools-equipment</loc>');
    expect(res.text).toContain('<loc>http://localhost:5173/rent/in/st-ann</loc>');
    expect(res.text).not.toContain('/rent/generators/portland');
  });

  it('robots.txt blocks everything outside production', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.text).toBe('User-agent: *\nDisallow: /\n');
  });
});
