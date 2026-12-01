import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import {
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
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { id, slug } = await createLiveListing(owner, admin);
  const reporters = [];
  for (const name of ['a', 'b', 'c']) {
    reporters.push(
      (await registerVerifiedUser(`${name}@example.com`, `Reporter ${name.toUpperCase()}`)).client,
    );
  }
  await processOutbox();
  sentEmails.length = 0;
  return { owner, admin, id, slug, reporters };
}

const report = (c: ReturnType<typeof client>, slug: string, reason = 'scam') =>
  c.post(`/api/listings/${slug}/reports`, {
    reason,
    details: 'Asked me to pay a deposit by wire first.',
  });

describe('reporting listings', () => {
  it('signed-in users can report once; owners and visitors cannot', async () => {
    const { owner, slug, reporters } = await setup();
    expect((await report(client(), slug)).status).toBe(401);
    expect((await report(owner, slug)).status).toBe(400);
    expect(
      (await reporters[0]!.post(`/api/listings/${slug}/reports`, { reason: 'nonsense' })).status,
    ).toBe(400);
    expect((await report(reporters[0]!, slug)).status).toBe(201);
    const again = await report(reporters[0]!, slug);
    expect(again.status).toBe(200);
    expect(again.body.alreadyReported).toBe(true);
  });

  it('admins see reports grouped by listing', async () => {
    const { admin, owner, id, slug, reporters } = await setup();
    await report(reporters[0]!, slug);
    await report(reporters[1]!, slug, 'misleading');
    expect((await owner.get('/api/admin/reports')).status).toBe(403);
    const groups = (await admin.get('/api/admin/reports')).body.items;
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ listing: { id, hiddenByReports: false }, openCount: 2 });
    expect((await admin.get('/api/admin/overview')).body.openReports).toBe(1);
  });

  it('enough reports hide the listing until an admin reviews it; dismissing restores it', async () => {
    const { admin, slug, id, reporters } = await setup();
    for (const r of reporters) await report(r, slug);
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(404);
    await processOutbox();
    expect(sentEmails.some((e) => e.to === 'owner@example.com')).toBe(true);

    const [group] = (await admin.get('/api/admin/reports')).body.items;
    expect(group.listing.hiddenByReports).toBe(true);

    expect((await admin.post(`/api/admin/listings/${id}/reports/dismiss`)).status).toBe(204);
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(200);
    expect((await admin.get('/api/admin/reports')).body.items).toHaveLength(0);
    expect((await admin.get('/api/admin/reports?status=resolved')).body.items[0].resolution).toBe(
      'dismissed',
    );
  });

  it('admins can take a reported listing down with a reason', async () => {
    const { admin, slug, id, reporters } = await setup();
    await report(reporters[0]!, slug);
    const res = await admin.post(`/api/admin/listings/${id}/reports/remove`, {
      reason: 'Confirmed scam: asked renters for wire transfers.',
    });
    expect(res.status).toBe(204);
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(404);
    const listing = (await admin.get(`/api/admin/listings/${id}`)).body.listing;
    expect(listing.status).toBe('suspended');
  });
});
