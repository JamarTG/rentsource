import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { seedReferenceData } from '../src/db/seed/index.js';
import { reopenListingsOnReturnDate } from '../src/modules/listings/listings.jobs.js';
import {
  client,
  createLiveListing,
  listingInput,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function liveOwner() {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  const { id, slug } = await createLiveListing(owner, admin);
  return { owner, id, slug };
}

describe('"Available again on" date', () => {
  it('shows renters when an unavailable item is free again', async () => {
    const { owner, id, slug } = await liveOwner();
    const day = addDays(jamaicaToday(), 10);
    const res = await owner.put(
      `/api/my/listings/${id}`,
      await listingInput({ availabilityStatus: 'unavailable', availableFrom: day }),
    );
    expect(res.status).toBe(200);
    const page = await client().get(`/api/listings/${slug}`);
    expect(page.body.listing).toMatchObject({
      availabilityStatus: 'unavailable',
      availableFrom: day,
    });
  });

  it('is dropped when the item is not unavailable', async () => {
    const { owner, id } = await liveOwner();
    await owner.put(
      `/api/my/listings/${id}`,
      await listingInput({
        availabilityStatus: 'available',
        availableFrom: addDays(jamaicaToday(), 5),
      }),
    );
    expect((await owner.get(`/api/my/listings/${id}`)).body.listing.availableFrom).toBeNull();
  });

  it('must be after today and within a year', async () => {
    const { owner, id } = await liveOwner();
    for (const day of [jamaicaToday(), addDays(jamaicaToday(), 400)]) {
      const res = await owner.put(
        `/api/my/listings/${id}`,
        await listingInput({ availabilityStatus: 'unavailable', availableFrom: day }),
      );
      expect(res.status, day).toBe(400);
    }
  });

  it('switches to "Ask owner about dates" on the day, never straight to "Available"', async () => {
    const { owner, id } = await liveOwner();
    const day = addDays(jamaicaToday(), 3);
    await owner.put(
      `/api/my/listings/${id}`,
      await listingInput({ availabilityStatus: 'unavailable', availableFrom: day }),
    );
    expect(await reopenListingsOnReturnDate(addDays(day, -1))).toBe(0);
    expect(await reopenListingsOnReturnDate(day)).toBe(1);
    const { listing } = (await owner.get(`/api/my/listings/${id}`)).body;
    expect(listing).toMatchObject({ availabilityStatus: 'check_with_owner', availableFrom: null });
  });
});
