import { describe, expect, it } from 'vitest';
import { client, registerAdmin, registerVerifiedUser, useTestDatabase } from './helpers.js';

useTestDatabase();

const thirtyDays = { kind: 'listing', name: '30 days', durationDays: 30, priceCents: 150000 };

describe('listing packages', () => {
  it('only admins can manage packages', async () => {
    const { client: owner } = await registerVerifiedUser();
    expect((await owner.post('/api/admin/packages', thirtyDays)).status).toBe(403);
    expect((await owner.get('/api/admin/packages')).status).toBe(403);
  });

  it('admins create and edit packages with validated prices', async () => {
    const { client: admin } = await registerAdmin();
    const invalid = await admin.post('/api/admin/packages', { ...thirtyDays, priceCents: 12.5 });
    expect(invalid.status).toBe(400);

    const created = await admin.post('/api/admin/packages', thirtyDays);
    expect(created.status).toBe(201);
    expect(created.body.package).toMatchObject({ ...thirtyDays, isActive: true });

    const id = created.body.package.id;
    const updated = await admin.patch(`/api/admin/packages/${id}`, { priceCents: 180000 });
    expect(updated.body.package).toMatchObject({
      priceCents: 180000,
      isActive: true,
      name: '30 days',
    });
  });

  it('only active packages are offered to owners', async () => {
    const { client: admin } = await registerAdmin();
    const a = (await admin.post('/api/admin/packages', thirtyDays)).body.package;
    await admin.post('/api/admin/packages', {
      ...thirtyDays,
      kind: 'featured',
      name: 'Featured week',
      durationDays: 7,
    });
    await admin.patch(`/api/admin/packages/${a.id}`, { isActive: false });

    const all = (await client().get('/api/packages')).body.packages;
    expect(all.map((p: { name: string }) => p.name)).toEqual(['Featured week']);
    const listingOnly = (await client().get('/api/packages?kind=listing')).body.packages;
    expect(listingOnly).toEqual([]);
  });
});
