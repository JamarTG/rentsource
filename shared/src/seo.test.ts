import { describe, expect, it } from 'vitest';
import { clip, listingPageTitle, searchPageTitle, searchPath } from './seo.js';

describe('searchPath', () => {
  it('puts category and parish in the path', () => {
    expect(searchPath('generators', 'st-catherine')).toBe('/rent/generators/st-catherine');
    expect(searchPath('generators')).toBe('/rent/generators');
    expect(searchPath(null, 'portland')).toBe('/rent/in/portland');
    expect(searchPath()).toBe('/');
  });
});

describe('titles', () => {
  it('names the category and place', () => {
    expect(searchPageTitle('Generators', 'St. Catherine')).toBe(
      'Generators for rent in St. Catherine, Jamaica | RentSource',
    );
    expect(searchPageTitle(null, 'Portland')).toBe(
      'Items for rent in Portland, Jamaica | RentSource',
    );
  });

  it('includes price and parish for a listing', () => {
    expect(
      listingPageTitle({
        title: 'Honda Generator',
        priceCents: 450000,
        pricePeriod: 'day',
        parish: { name: 'St. Ann' },
      }),
    ).toBe('Honda Generator for rent in St. Ann – J$4,500 per day | RentSource');
  });
});

describe('clip', () => {
  it('cuts long text at a word with an ellipsis', () => {
    const text = 'word '.repeat(60);
    const clipped = clip(text, 50);
    expect(clipped.length).toBeLessThanOrEqual(50);
    expect(clipped.endsWith('word…')).toBe(true);
  });

  it('leaves short text alone and flattens whitespace', () => {
    expect(clip('a\n\n b')).toBe('a b');
  });
});
