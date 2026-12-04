import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import {
  CONVERSATION_REPORT_TRANSCRIPT_LIMIT,
  type ConversationReport,
  type ConversationReportReason,
  type ReportedMessage,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import {
  conversationReports,
  listings,
  messages,
  users,
  wantedPosts,
  type User,
} from '../../db/schema/index.js';
import { storage } from '../../lib/storage.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { ownConversation } from '../messages/messages.service.js';

async function subjectOf(conversation: {
  listingId: number | null;
  wantedId: number | null;
}): Promise<string | null> {
  if (conversation.listingId) {
    const [row] = await db
      .select({ title: listings.title })
      .from(listings)
      .where(eq(listings.id, conversation.listingId));
    return row ? `Listing: ${row.title}` : null;
  }
  if (conversation.wantedId) {
    const [row] = await db
      .select({ title: wantedPosts.title })
      .from(wantedPosts)
      .where(eq(wantedPosts.id, conversation.wantedId));
    return row ? `Wanted: ${row.title}` : null;
  }
  return null;
}

/**
 * Reports the other person in one of the reporter's chats. One open report per person per
 * chat; once staff have reviewed it, a new report can be filed if things continue.
 */
export async function reportConversation(
  reporter: User,
  conversationId: number,
  reason: ConversationReportReason,
  details: string | null,
): Promise<{ alreadyReported: boolean }> {
  const conversation = await ownConversation(reporter, conversationId);
  if (conversation.isStaff) {
    throw badRequest('Chats with the RentSource team can’t be reported.', 'staff_conversation');
  }
  const reportedUserId =
    conversation.ownerId === reporter.id ? conversation.renterId : conversation.ownerId;

  const [open] = await db
    .select({ id: conversationReports.id })
    .from(conversationReports)
    .where(
      and(
        eq(conversationReports.conversationId, conversation.id),
        eq(conversationReports.reporterId, reporter.id),
        isNull(conversationReports.resolvedAt),
      ),
    )
    .limit(1);
  if (open) return { alreadyReported: true };

  const latest = await db
    .select({
      senderId: messages.senderId,
      kind: messages.kind,
      body: messages.body,
      photoKey: messages.photoKey,
      deletedAt: messages.deletedAt,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(eq(messages.conversationId, conversation.id))
    .orderBy(desc(messages.id))
    .limit(CONVERSATION_REPORT_TRANSCRIPT_LIMIT);
  const transcript: ReportedMessage[] = latest.reverse().map((m) => ({
    fromReporter: m.senderId === reporter.id,
    kind: m.kind,
    body: m.body,
    photoUrl: m.photoKey ? storage.publicUrl(`${m.photoKey}.webp`) : null,
    createdAt: m.createdAt.toISOString(),
    deleted: m.deletedAt !== null,
  }));

  await db.insert(conversationReports).values({
    conversationId: conversation.id,
    reporterId: reporter.id,
    reportedUserId,
    reason,
    details,
    subject: (await subjectOf(conversation))?.slice(0, 160) ?? null,
    transcript,
  });
  return { alreadyReported: false };
}

export async function listConversationReports(open: boolean): Promise<ConversationReport[]> {
  const reporter = alias(users, 'reporter');
  const rows = await db
    .select({
      report: conversationReports,
      reporterName: reporter.fullName,
      reported: {
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        status: users.status,
        role: users.role,
      },
    })
    .from(conversationReports)
    .innerJoin(users, eq(users.id, conversationReports.reportedUserId))
    .innerJoin(reporter, eq(reporter.id, conversationReports.reporterId))
    .where(
      open ? isNull(conversationReports.resolvedAt) : isNotNull(conversationReports.resolvedAt),
    )
    .orderBy(desc(open ? conversationReports.createdAt : conversationReports.resolvedAt))
    .limit(200);

  return rows.map(({ report: r, reporterName, reported }) => ({
    id: r.id,
    reason: r.reason,
    details: r.details,
    createdAt: r.createdAt.toISOString(),
    conversationId: r.conversationId,
    subject: r.subject,
    reporter: { id: r.reporterId, fullName: reporterName },
    reported,
    transcript: r.transcript,
    resolution: r.resolution,
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
  }));
}

export async function countOpenConversationReports(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(conversationReports)
    .where(isNull(conversationReports.resolvedAt));
  return Number(row?.n ?? 0);
}

/**
 * Closes a report. `actioned` means staff did something about it (e.g. warned or banned the
 * person, which they do from the user's admin page); `dismissed` means nothing was needed.
 */
export async function resolveConversationReport(
  admin: User,
  reportId: number,
  resolution: 'dismissed' | 'actioned',
): Promise<void> {
  const [result] = await db
    .update(conversationReports)
    .set({ resolvedAt: new Date(), resolvedBy: admin.id, resolution })
    .where(and(eq(conversationReports.id, reportId), isNull(conversationReports.resolvedAt)));
  if (result.affectedRows === 0) {
    throw notFound('This report is already closed or doesn’t exist.');
  }
}
