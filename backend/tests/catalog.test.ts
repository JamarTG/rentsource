import { describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { client, useTestDatabase } from './helpers.js';

useTestDatabase();

describe('reference data', () => {
  it('lists all 13 locations in order', async () => {
    await seedReferenceData();
    const res = await client().get('/api/parishes');
    expect(res.status).toBe(200);
    expect(res.body.parishes).toHaveLength(13);
    expect(res.body.parishes[0]).toMatchObject({
      slug: 'kingston-st-andrew',
      name: 'Kingston & St. Andrew',
    });
  });

  it('returns active categories as a tree, with Other last', async () => {
    await seedReferenceData();
    const res = await client().get('/api/categories');
    expect(res.status).toBe(200);

    const slugs = res.body.categories.map((c: { slug: string }) => c.slug);
    expect(slugs).toContain('tools-equipment');
    expect(slugs).toEqual(expect.arrayContaining(['vehicles', 'property']));
    expect(slugs.at(-1)).toBe('other');

    const tools = res.body.categories.find((c: { slug: string }) => c.slug === 'tools-equipment');
    expect(tools.children.map((c: { slug: string }) => c.slug)).toContain('generators');
  });

  it('seeding twice does not duplicate rows', async () => {
    await seedReferenceData();
    await seedReferenceData();
    const res = await client().get('/api/parishes');
    expect(res.body.parishes).toHaveLength(13);
  });
});

describe('category coverage', () => {
  it('gives every category with subcategories an "Other" option, listed last', async () => {
    await seedReferenceData();
    const { body } = await client().get('/api/categories');
    for (const category of body.categories as {
      slug: string;
      children: { slug: string; name: string }[];
    }[]) {
      if (category.children.length === 0) continue;
      const last = category.children.at(-1)!;
      expect(last.slug).toBe(`other-${category.slug}`);
      expect(last.name).toMatch(/^Other /);
    }
  });
});
