import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

describe('favourites', () => {
  it('saves, lists and removes a listing', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id, slug } = await createLiveListing(owner, admin);
    const { client: renter } = await registerVerifiedUser('renter@example.com');

    expect((await renter.put(`/api/my/favourites/${id}`)).status).toBe(204);
    expect((await renter.put(`/api/my/favourites/${id}`)).status).toBe(204);

    const ids = await renter.get('/api/my/favourites/ids');
    expect(ids.body.ids).toEqual([id]);
    const list = await renter.get('/api/my/favourites');
    expect(list.body.items.map((l: { slug: string }) => l.slug)).toEqual([slug]);

    expect((await renter.delete(`/api/my/favourites/${id}`)).status).toBe(204);
    expect((await renter.get('/api/my/favourites/ids')).body.ids).toEqual([]);
  });

  it('hides saved listings that stop being public', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id } = await createLiveListing(owner, admin);
    const { client: renter } = await registerVerifiedUser('renter@example.com');
    await renter.put(`/api/my/favourites/${id}`);

    await owner.post(`/api/my/listings/${id}/pause`);
    expect((await renter.get('/api/my/favourites')).body.items).toEqual([]);
    expect((await renter.put(`/api/my/favourites/${id}`)).status).toBe(404);
  });

  it('requires signing in', async () => {
    expect((await client().get('/api/my/favourites')).status).toBe(401);
    expect((await client().put('/api/my/favourites/1')).status).toBe(401);
  });
});
