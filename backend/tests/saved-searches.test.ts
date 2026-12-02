import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db/client.js';
import { savedSearches } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { sendSavedSearchAlerts } from '../src/modules/saved-searches/saved-searches.service.js';
import {
  categoryId,
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function setup() {
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  return { renter, owner, admin };
}

const generatorSearch = {
  query: { q: 'generator', parish: 'kingston-st-andrew', maxPrice: '10000' },
};

describe('saved searches', () => {
  it('saves, lists with a readable label, dedupes and deletes', async () => {
    const { renter } = await setup();
    expect((await client().post('/api/my/saved-searches', generatorSearch)).status).toBe(401);
    expect((await renter.post('/api/my/saved-searches', { query: {} })).status).toBe(400);

    const saved = await renter.post('/api/my/saved-searches', generatorSearch);
    expect(saved.status).toBe(201);
    expect(saved.body.savedSearch.label).toBe(
      '"generator" · Kingston & St. Andrew · Under J$10,000',
    );
    expect(saved.body.savedSearch.query).toEqual({
      maxPrice: '10000',
      parish: 'kingston-st-andrew',
      q: 'generator',
    });

    const again = await renter.post('/api/my/saved-searches', generatorSearch);
    expect(again.body.savedSearch.id).toBe(saved.body.savedSearch.id);
    expect((await renter.get('/api/my/saved-searches')).body.items).toHaveLength(1);

    const { client: other } = await registerVerifiedUser('other@example.com', 'Other');
    expect((await other.delete(`/api/my/saved-searches/${saved.body.savedSearch.id}`)).status).toBe(
      404,
    );
    expect(
      (await renter.delete(`/api/my/saved-searches/${saved.body.savedSearch.id}`)).status,
    ).toBe(204);
    expect((await renter.get('/api/my/saved-searches')).body.items).toHaveLength(0);
  });

  it('emails new matching listings once, and respects the alerts switch', async () => {
    const { renter, owner, admin } = await setup();
    const { savedSearch } = (await renter.post('/api/my/saved-searches', generatorSearch)).body;
    await db.update(savedSearches).set({ lastAlertedAt: new Date(Date.now() - 60_000) });

    await createLiveListing(owner, admin);
    await createLiveListing(owner, admin, {
      title: 'Garden hose',
      description: 'A long garden hose for watering.',
      categoryId: await categoryId('garden-yard'),
    });
    await processOutbox();
    sentEmails.length = 0;

    expect(await sendSavedSearchAlerts()).toBe(1);
    await processOutbox();
    const alert = sentEmails.find((e) => e.to === 'renter@example.com');
    expect(alert?.subject).toContain('1 new listing');
    expect(alert?.text).toContain('Honda 6500W Generator');
    expect(alert?.text).not.toContain('Garden hose');

    expect(await sendSavedSearchAlerts()).toBe(0);

    await renter.patch(`/api/my/saved-searches/${savedSearch.id}`, { emailAlerts: false });
    await db.update(savedSearches).set({ lastAlertedAt: new Date(Date.now() - 60_000) });
    await createLiveListing(owner, admin, { title: 'Small generator 2000W' });
    expect(await sendSavedSearchAlerts()).toBe(0);
  });
});
