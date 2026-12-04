import { describe, expect, it } from 'vitest';
import { guessCategory, searchCategories } from './category-search.js';

const categories = [
  { slug: 'power-tools', name: 'Power tools', parentName: 'Tools & Equipment' },
  { slug: 'generators', name: 'Generators', parentName: 'Tools & Equipment' },
  { slug: 'garden-yard', name: 'Garden & yard', parentName: 'Tools & Equipment' },
  { slug: 'speakers-sound-systems', name: 'Speakers & sound systems', parentName: 'Sound & Music' },
  { slug: 'office-furniture', name: 'Office furniture', parentName: 'Furniture' },
  { slug: 'tables-chairs', name: 'Tables & chairs', parentName: 'Events & Parties' },
  { slug: 'cars', name: 'Cars', parentName: 'Vehicles' },
];
const slugs = (list: { slug: string }[]) => list.map((c) => c.slug);

describe('searchCategories', () => {
  it('finds categories by everyday words, not just their names', () => {
    expect(slugs(searchCategories('drill', categories))).toEqual(['power-tools']);
    expect(slugs(searchCategories('weed whacker', categories))).toEqual(['garden-yard']);
    expect(slugs(searchCategories('sound sys', categories))[0]).toBe('speakers-sound-systems');
  });

  it('matches the parent category and ranks name matches first', () => {
    expect(slugs(searchCategories('tools', categories))).toEqual(
      expect.arrayContaining(['power-tools', 'generators', 'garden-yard']),
    );
    expect(slugs(searchCategories('gen', categories))[0]).toBe('generators');
  });

  it('shows everything for an empty search and nothing for nonsense', () => {
    expect(searchCategories('  ', categories)).toHaveLength(categories.length);
    expect(searchCategories('zzzq', categories)).toEqual([]);
  });
});

describe('guessCategory', () => {
  it('guesses from the title', () => {
    expect(guessCategory('Honda EU7000 inverter generator', categories)?.slug).toBe('generators');
    expect(guessCategory('JBL PartyBox 710', categories)?.slug).toBe('speakers-sound-systems');
    expect(guessCategory('Mercedes E-Class sedan', categories)?.slug).toBe('cars');
  });

  it('prefers longer phrases and gives up when unsure', () => {
    expect(guessCategory('Ergonomic office chair', categories)?.slug).toBe('office-furniture');
    expect(guessCategory('Baby stroller', categories)).toBeNull();
  });
});
