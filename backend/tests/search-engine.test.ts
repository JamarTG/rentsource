import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { clearSearchIndex } from '../src/modules/listings/search-engine.js';
import {
  categoryId,
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();

// Runs only when a Meilisearch is available (TEST_MEILI_URL); see tests/setup/env.ts.
describe.skipIf(!process.env.TEST_MEILI_URL)('search with Meilisearch', () => {
  beforeEach(async () => {
    await seedReferenceData();
    await clearSearchIndex();
  });

  async function setup() {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const car = await createLiveListing(owner, admin, {
      title: 'Big Beast',
      description: 'Fast fast fast',
      categoryId: await categoryId('cars'),
    });
    const generator = await createLiveListing(owner, admin);
    return { owner, admin, car, generator };
  }

  const titles = async (q: string) =>
    (await client().get(`/api/listings?q=${encodeURIComponent(q)}`)).body.items.map(
      (l: { title: string }) => l.title,
    );

  it('finds a listing by its title, even with a typo or half a word', async () => {
    await setup();
    expect(await titles('big beast')).toEqual(['Big Beast']);
    expect(await titles('beest')).toEqual(['Big Beast']);
    expect(await titles('gener')).toEqual(['Honda 6500W Generator']);
  });

  it('finds a listing by its category, and by words that mean the same', async () => {
    await setup();
    expect(await titles('car')).toEqual(['Big Beast']);
    expect(await titles('vehicle')).toEqual(['Big Beast']);
  });

  it('never shows listings that are not public, even though they are indexed', async () => {
    const { owner, car } = await setup();
    await owner.post(`/api/my/listings/${car.id}/pause`);
    expect(await titles('big beast')).toEqual([]);
  });

  it('picks up edits straight away', async () => {
    const { owner, generator } = await setup();
    const current = (await owner.get(`/api/my/listings/${generator.id}`)).body.listing;
    await owner.put(`/api/my/listings/${generator.id}`, {
      title: 'Quiet inverter power unit',
      categoryId: current.categoryId,
      description: current.description,
      priceCents: current.priceCents,
      pricePeriod: current.pricePeriod,
      parishId: current.parishId,
      pickupAvailable: current.pickupAvailable,
      deliveryAvailable: current.deliveryAvailable,
      deliveryNotes: current.deliveryNotes,
      availabilityStatus: current.availabilityStatus,
      conditions: current.conditions,
    });
    expect(await titles('inverter')).toEqual(['Quiet inverter power unit']);
  });

  it('returns nothing when nothing matches', async () => {
    await setup();
    expect(await titles('trampoline')).toEqual([]);
  });
});
