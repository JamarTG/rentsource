import { and, asc, count, desc, eq, gt, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import type {
  AdminVerification,
  MyVerification,
  VerificationOffer,
  VerificationStatus,
} from '@rentsource/shared';
import type { z } from 'zod';
import type { verificationApplicationSchema } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  businessVerifications,
  listingPackages,
  users,
  type BusinessVerificationRow,
  type User,
} from '../../db/schema/index.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import {
  verificationApprovedTemplate,
  verificationDeclinedTemplate,
  verificationReceivedTemplate,
} from '../../lib/email/templates/verification.js';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors.js';

type Application = z.output<typeof verificationApplicationSchema>;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A verified business can apply to renew this many days before its badge ends. */
const RENEW_WINDOW_DAYS = 30;

const firstName = (fullName: string) => fullName.split(' ')[0] ?? fullName;
const accountUrl = () => `${env.APP_URL}/account`;

const isActive = (
  row: Pick<BusinessVerificationRow, 'status' | 'verifiedUntil'>,
  now = new Date(),
) => row.status === 'approved' && row.verifiedUntil !== null && row.verifiedUntil > now;

/** The price comes from the admin-managed "Business verification" package (cheapest active). */
async function currentPackage() {
  const [pkg] = await db
    .select()
    .from(listingPackages)
    .where(and(eq(listingPackages.kind, 'verification'), eq(listingPackages.isActive, true)))
    .orderBy(asc(listingPackages.priceCents))
    .limit(1);
  return pkg;
}

async function latestFor(userId: number): Promise<BusinessVerificationRow | undefined> {
  const [row] = await db
    .select()
    .from(businessVerifications)
    .where(eq(businessVerifications.userId, userId))
    .orderBy(desc(businessVerifications.createdAt), desc(businessVerifications.id))
    .limit(1);
  return row;
}

function toMine(row: BusinessVerificationRow): MyVerification {
  return {
    status: row.status,
    businessName: row.businessName,
    active: isActive(row),
    verifiedUntil: row.verifiedUntil?.toISOString() ?? null,
    decisionReason: row.decisionReason,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getMyVerification(user: User) {
  const [latest, pkg] = await Promise.all([latestFor(user.id), currentPackage()]);
  const offer: VerificationOffer | null = pkg
    ? { priceCents: pkg.priceCents, durationDays: pkg.durationDays }
    : null;
  return { verification: latest ? toMine(latest) : null, offer };
}

export async function applyForVerification(user: User, data: Application): Promise<MyVerification> {
  if (user.role === 'admin') throw forbidden('Staff accounts can’t be verified as businesses.');
  const offer = await currentPackage();
  if (!offer) {
    throw conflict('Business verification isn’t available right now.', 'verification_unavailable');
  }
  const latest = await latestFor(user.id);
  if (latest?.status === 'pending') {
    throw conflict('Your request is already with our team.', 'verification_pending');
  }
  if (
    latest &&
    isActive(latest) &&
    latest.verifiedUntil!.getTime() - Date.now() > RENEW_WINDOW_DAYS * DAY_MS
  ) {
    throw conflict('You’re already verified.', 'already_verified');
  }

  await db.transaction(async (tx) => {
    await tx.insert(businessVerifications).values({
      userId: user.id,
      packageId: offer.id,
      ...data,
      feeCents: offer.priceCents,
      durationDays: offer.durationDays,
    });
    await queueEmail(
      tx,
      user.email,
      'verification_received',
      verificationReceivedTemplate({
        name: firstName(user.fullName),
        businessName: data.businessName,
        feeCents: offer.priceCents,
        url: accountUrl(),
      }),
    );
  });
  kickOutbox();
  return toMine((await latestFor(user.id))!);
}

/** Verified business names for these users (only while the badge is current). */
export async function verifiedBusinessNames(userIds: number[]): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  if (userIds.length === 0) return result;
  const rows = await db
    .select({ userId: businessVerifications.userId, name: businessVerifications.businessName })
    .from(businessVerifications)
    .where(
      and(
        inArray(businessVerifications.userId, [...new Set(userIds)]),
        eq(businessVerifications.status, 'approved'),
        gt(businessVerifications.verifiedUntil, new Date()),
      ),
    )
    .orderBy(desc(businessVerifications.verifiedUntil));
  for (const row of rows) if (!result.has(row.userId)) result.set(row.userId, row.name);
  return result;
}

// ---------------------------------------------------------------------------------- Admin

const reviewers = alias(users, 'reviewers');

export async function listVerifications(status: VerificationStatus): Promise<AdminVerification[]> {
  const rows = await db
    .select({ v: businessVerifications, user: users, reviewer: reviewers.fullName })
    .from(businessVerifications)
    .innerJoin(users, eq(users.id, businessVerifications.userId))
    .leftJoin(reviewers, eq(reviewers.id, businessVerifications.reviewedBy))
    .where(eq(businessVerifications.status, status))
    .orderBy(
      status === 'pending'
        ? asc(businessVerifications.createdAt)
        : desc(businessVerifications.updatedAt),
    )
    .limit(200);
  return rows.map(({ v, user, reviewer }) => ({
    id: v.id,
    status: v.status,
    user: { id: user.id, fullName: user.fullName, email: user.email },
    businessName: v.businessName,
    registrationNumber: v.registrationNumber,
    phone: v.phone,
    address: v.address,
    website: v.website,
    feeCents: v.feeCents,
    durationDays: v.durationDays,
    paymentNote: v.paymentNote,
    decisionReason: v.decisionReason,
    reviewedBy: reviewer,
    reviewedAt: v.reviewedAt?.toISOString() ?? null,
    verifiedUntil: v.verifiedUntil?.toISOString() ?? null,
    createdAt: v.createdAt.toISOString(),
  }));
}

async function getRow(id: number) {
  const [row] = await db
    .select({ v: businessVerifications, user: users })
    .from(businessVerifications)
    .innerJoin(users, eq(users.id, businessVerifications.userId))
    .where(eq(businessVerifications.id, id));
  if (!row) throw notFound('Verification request not found.');
  return row;
}

export async function approveVerification(admin: User, id: number, paymentNote: string) {
  const { v, user } = await getRow(id);
  if (v.status !== 'pending') throw conflict('This request was already decided.', 'not_pending');
  if (user.status !== 'active')
    throw badRequest('This account is banned or deleted.', 'user_inactive');

  // Renewing early adds the new period on top of what's left, so nobody loses days.
  const previous = await db
    .select({ until: businessVerifications.verifiedUntil })
    .from(businessVerifications)
    .where(
      and(
        eq(businessVerifications.userId, user.id),
        eq(businessVerifications.status, 'approved'),
        gt(businessVerifications.verifiedUntil, new Date()),
      ),
    )
    .orderBy(desc(businessVerifications.verifiedUntil))
    .limit(1);
  const start = previous[0]?.until ?? new Date();
  const until = new Date(start.getTime() + v.durationDays * DAY_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(businessVerifications)
      .set({
        status: 'approved',
        paymentNote,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
        verifiedUntil: until,
      })
      .where(and(eq(businessVerifications.id, id), eq(businessVerifications.status, 'pending')));
    await queueEmail(
      tx,
      user.email,
      'verification_approved',
      verificationApprovedTemplate({
        name: firstName(user.fullName),
        businessName: v.businessName,
        until,
        url: accountUrl(),
      }),
    );
  });
  kickOutbox();
}

/** Reject a pending request, or revoke an approved one. The reason is emailed to the business. */
export async function declineVerification(admin: User, id: number, reason: string) {
  const { v, user } = await getRow(id);
  const revoke = v.status === 'approved';
  if (v.status !== 'pending' && !revoke) {
    throw conflict('This request was already decided.', 'not_pending');
  }
  await db.transaction(async (tx) => {
    await tx
      .update(businessVerifications)
      .set({
        status: revoke ? 'revoked' : 'rejected',
        decisionReason: reason,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
        ...(revoke ? { verifiedUntil: new Date() } : {}),
      })
      .where(eq(businessVerifications.id, id));
    await queueEmail(
      tx,
      user.email,
      'verification_declined',
      verificationDeclinedTemplate({
        name: firstName(user.fullName),
        businessName: v.businessName,
        reason,
        revoked: revoke,
        url: accountUrl(),
      }),
    );
  });
  kickOutbox();
}

export async function pendingVerificationCount(): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(businessVerifications)
    .where(eq(businessVerifications.status, 'pending'));
  return row?.n ?? 0;
}
