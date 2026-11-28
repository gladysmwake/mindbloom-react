import { CircleMessage, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { checkCohortAndGenderAccess, normalizeAgeBand } from './community.cohort.js';
import {
  CreateSmallWinInput,
  CreateCircleMessageInput,
  UpdateCircleMessageInput,
  ReactCircleMessageInput,
  ReportMessageInput,
  ModerateReportInput,
  CreateStoryInput,
} from './community.schema.js';
import { buildPaginatedResponse } from '../../utils/pagination.js';
import { assertCommunityContentSafe } from '../../utils/contentFilter.js';
import { notifyCircleMessage, notifyRsvpConfirmed } from '../../services/notifications.service.js';
import { uploadVoiceNoteIfConfigured } from '../../services/storage.service.js';
import { broadcastCircleEvent } from '../../services/circleStream.service.js';

function formatMessageForClient(msg: CircleMessage, viewerUserId: string) {
  return {
    id: msg.id,
    circleId: msg.circleId,
    sender: msg.userId === viewerUserId ? 'You' : msg.senderName,
    emoji: msg.senderEmoji,
    text: msg.text,
    voiceNote: msg.voiceNote ?? null,
    replyTo: msg.replyTo ?? null,
    reactions: (msg.reactions as Record<string, number>) || {},
    edited: Boolean(msg.edited),
    isMe: msg.userId === viewerUserId,
    createdAt: msg.createdAt,
  };
}

export class CommunityService {
  // ── Baraza Spaces (cohort-isolated, gender-aligned) ─────────────────────

  static async listSpaces(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ageBand: true, gender: true },
    });

    const userAgeBand = normalizeAgeBand(user?.ageBand);

    // Return spaces matching the user's age cohort OR open to all
    const all = await prisma.communitySpace.findMany({
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
    });

    return all.filter((space) => {
      if (space.ageGroup === 'all') return true;
      return normalizeAgeBand(space.ageGroup) === userAgeBand;
    });
  }

  static async getSpace(userId: string, spaceId: string) {
    const [user, space] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { ageBand: true, gender: true } }),
      prisma.communitySpace.findUnique({ where: { id: spaceId } }),
    ]);
    if (!space) return null;

    const access = checkCohortAndGenderAccess(
      { ageBand: user?.ageBand, gender: user?.gender },
      { ageGroup: space.ageGroup, allowedGenders: space.allowedGenders }
    );
    if (!access.allowed) {
      const err = Object.assign(new Error(access.reason || 'Access denied'), { statusCode: 403, code: 'COHORT_LOCKED' });
      throw err;
    }
    return space;
  }

  /**
   * Enforces cohort/gender isolation before any circle action.
   * Throws 403 if the user doesn't qualify for this space.
   */
  private static async assertSpaceAccess(userId: string, circleId: string) {
    const [user, space] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { ageBand: true, gender: true } }),
      prisma.communitySpace.findUnique({ where: { id: circleId } }),
    ]);

    if (!space) {
      throw Object.assign(new Error('Circle not found.'), { statusCode: 404, code: 'NOT_FOUND' });
    }

    const access = checkCohortAndGenderAccess(
      { ageBand: user?.ageBand, gender: user?.gender },
      { ageGroup: space.ageGroup, allowedGenders: space.allowedGenders }
    );
    if (!access.allowed) {
      throw Object.assign(new Error(access.reason || 'Access denied.'), { statusCode: 403, code: 'COHORT_LOCKED' });
    }

    return space;
  }

  /**
   * Join a Baraza circle. Enforces cohort/gender access.
   * Auto-spawns a _part2 overflow circle when the 12-member cap is reached.
   */
  static async joinCircleWithOverflow(userId: string, circleId: string) {
    const space = await CommunityService.assertSpaceAccess(userId, circleId);

    // If at capacity, find or create an overflow sibling
    if (space.memberCount >= space.maxMembers) {
      const overflowSlug = `${space.slug}_part${space.cohortNumber + 1}`;
      let overflow = await prisma.communitySpace.findUnique({ where: { slug: overflowSlug } });

      if (!overflow) {
        overflow = await prisma.communitySpace.create({
          data: {
            slug: overflowSlug,
            title: `${space.title} (Part ${space.cohortNumber + 1})`,
            category: space.category,
            circlePurpose: space.circlePurpose,
            description: space.description,
            ageGroup: space.ageGroup,
            allowedGenders: space.allowedGenders,
            issues: space.issues,
            interests: space.interests,
            maxMembers: space.maxMembers,
            isSensitive: space.isSensitive,
            requiresSafetyAck: space.requiresSafetyAck,
            isOverflowCohort: true,
            parentCircleId: space.id,
            cohortNumber: space.cohortNumber + 1,
            sortOrder: space.sortOrder + 1,
          },
        });
      }

      await prisma.communitySpace.update({
        where: { id: overflow.id },
        data: { memberCount: { increment: 1 } },
      });
      return { joined: overflow, overflowed: true };
    }

    await prisma.communitySpace.update({
      where: { id: circleId },
      data: { memberCount: { increment: 1 } },
    });
    return { joined: space, overflowed: false };
  }

  static async leaveCircle(userId: string, circleId: string) {
    // Ensure the circle exists; we still let them leave even if cohort check would fail
    const space = await prisma.communitySpace.findUnique({ where: { id: circleId } });
    if (!space) {
      throw Object.assign(new Error('Circle not found.'), { statusCode: 404, code: 'NOT_FOUND' });
    }

    if (space.memberCount > 0) {
      await prisma.communitySpace.update({
        where: { id: circleId },
        data: { memberCount: { decrement: 1 } },
      });
    }
    return { left: true, circleId };
  }

  // ── Small Wins (immutable: create, paginated list, cheer) ─────────────────
  static async listSmallWins(userId: string, page = 1, perPage = 10) {
    const skip = (page - 1) * perPage;
    const where = {
      OR: [{ userId }, { isPublic: true }],
    };

    const [items, total] = await Promise.all([
      prisma.smallWin.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: perPage,
        select: {
          id: true,
          title: true,
          category: true,
          cheerCount: true,
          isPublic: true,
          createdAt: true,
          user: {
            select: { nickname: true, avatarId: true },
          },
        },
      }),
      prisma.smallWin.count({ where }),
    ]);

    return buildPaginatedResponse(items, total, page, perPage);
  }

  static async createSmallWin(userId: string, input: CreateSmallWinInput) {
    assertCommunityContentSafe(input.title);
    return prisma.smallWin.create({
      data: {
        userId,
        title: input.title.trim(),
        category: input.category,
        isPublic: input.isPublic,
        cheerCount: 1,
      },
    });
  }

  static async cheerSmallWin(userId: string, winId: string) {
    const win = await prisma.smallWin.findFirst({
      where: {
        id: winId,
        OR: [{ userId }, { isPublic: true }],
      },
    });
    if (!win) return null;

    return prisma.smallWin.update({
      where: { id: winId },
      data: { cheerCount: { increment: 1 } },
    });
  }

  // ── Baraza Circle Chat (24-hour ephemeral TTL, exempting open reports) ─────
  static async purgeExpiredCircleMessages(ttlHours = 24): Promise<number> {
    const cutoff = new Date(Date.now() - ttlHours * 60 * 60 * 1000);
    const openReports = await prisma.messageReport.findMany({
      where: { status: 'OPEN' },
      select: { messageId: true },
    });
    const protectedIds = openReports.map((r) => r.messageId);

    const result = await prisma.circleMessage.deleteMany({
      where: {
        createdAt: { lt: cutoff },
        ...(protectedIds.length > 0 ? { id: { notIn: protectedIds } } : {}),
      },
    });
    return result.count;
  }

  static async listCircleMessages(viewerUserId: string, circleId: string, page = 1, perPage = 30) {
    const skip = (page - 1) * perPage;
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const where = { circleId, createdAt: { gte: cutoff } };

    const [rows, total] = await Promise.all([
      prisma.circleMessage.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip,
        take: perPage,
      }),
      prisma.circleMessage.count({ where }),
    ]);

    return buildPaginatedResponse(
      rows.map((r) => formatMessageForClient(r, viewerUserId)),
      total,
      page,
      perPage
    );
  }

  static async createCircleMessage(
    userId: string,
    nickname: string,
    circleId: string,
    input: CreateCircleMessageInput
  ) {
    assertCommunityContentSafe(input.text);
    const storedVoiceNote = await uploadVoiceNoteIfConfigured(circleId, userId, input.voiceNote);

    const created = await prisma.circleMessage.create({
      data: {
        circleId,
        userId,
        senderName: nickname || 'Peer',
        senderEmoji: input.senderEmoji || '🌱',
        text: (input.text || '').trim(),
        voiceNote: (storedVoiceNote as unknown as Prisma.InputJsonValue) ?? undefined,
        replyTo: input.replyTo ?? undefined,
        reactions: {},
      },
    });

    broadcastCircleEvent(circleId, 'message:created', {
      ...formatMessageForClient(created, ''),
      userId,
    });

    // Fire-and-forget push notification to all OTHER circle participants
    const preview = (input.text || '').trim().slice(0, 100);
    notifyCircleMessage(
      circleId,
      userId,
      nickname || 'Someone',
      preview || '📎 Sent an attachment'
    ).catch(() => {});

    return formatMessageForClient(created, userId);
  }

  static async updateCircleMessage(
    userId: string,
    circleId: string,
    msgId: string,
    input: UpdateCircleMessageInput
  ) {
    assertCommunityContentSafe(input.text);
    const existing = await prisma.circleMessage.findFirst({
      where: { id: msgId, circleId, userId },
    });
    if (!existing) return null;

    const updated = await prisma.circleMessage.update({
      where: { id: msgId },
      data: {
        text: input.text.trim(),
        edited: true,
      },
    });
    broadcastCircleEvent(circleId, 'message:updated', {
      ...formatMessageForClient(updated, ''),
      userId,
    });
    return formatMessageForClient(updated, userId);
  }

  static async deleteCircleMessage(userId: string, circleId: string, msgId: string) {
    const result = await prisma.circleMessage.deleteMany({
      where: { id: msgId, circleId, userId },
    });
    if (result.count > 0) {
      broadcastCircleEvent(circleId, 'message:deleted', { id: msgId });
    }
    return result.count > 0;
  }

  static async reactToCircleMessage(
    viewerUserId: string,
    circleId: string,
    msgId: string,
    input: ReactCircleMessageInput
  ) {
    const existing = await prisma.circleMessage.findFirst({
      where: { id: msgId, circleId },
    });
    if (!existing) return null;

    const current = (existing.reactions as Record<string, number>) || {};
    const nextReactions = {
      ...current,
      [input.key]: (current[input.key] || 0) + 1,
    };

    const updated = await prisma.circleMessage.update({
      where: { id: msgId },
      data: { reactions: nextReactions },
    });
    broadcastCircleEvent(circleId, 'message:reacted', {
      id: msgId,
      reactions: nextReactions,
    });
    return formatMessageForClient(updated, viewerUserId);
  }

  // ── Community Moderation & Reporting ───────────────────────────────────────
  static async reportCircleMessage(
    reporterId: string,
    circleId: string,
    messageId: string,
    input: ReportMessageInput
  ) {
    const target = await prisma.circleMessage.findFirst({
      where: { id: messageId, circleId },
      select: { id: true },
    });
    if (!target) return null;

    const report = await prisma.messageReport.upsert({
      where: { messageId_reporterId: { messageId, reporterId } },
      update: { reason: input.reason, details: input.details ?? null },
      create: {
        circleId,
        messageId,
        reporterId,
        reason: input.reason,
        details: input.details ?? null,
      },
    });
    return { id: report.id, reported: true };
  }

  static async listReports(page = 1, perPage = 20) {
    const skip = (page - 1) * perPage;
    const [items, total] = await Promise.all([
      prisma.messageReport.findMany({
        orderBy: [{ status: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: perPage,
      }),
      prisma.messageReport.count(),
    ]);
    return buildPaginatedResponse(items, total, page, perPage);
  }

  static async moderateReport(
    moderatorId: string,
    reportId: string,
    input: ModerateReportInput
  ) {
    const report = await prisma.messageReport.findUnique({ where: { id: reportId } });
    if (!report) return null;

    if (input.action === 'REMOVE_MESSAGE') {
      await prisma.circleMessage.deleteMany({
        where: { id: report.messageId, circleId: report.circleId },
      });
      broadcastCircleEvent(report.circleId, 'message:deleted', { id: report.messageId });
      await prisma.messageReport.updateMany({
        where: { messageId: report.messageId },
        data: { status: 'ACTIONED', reviewedBy: moderatorId },
      });
      return { id: reportId, status: 'ACTIONED', messageRemoved: true };
    }

    const updated = await prisma.messageReport.update({
      where: { id: reportId },
      data: { status: 'DISMISSED', reviewedBy: moderatorId },
    });
    return { id: updated.id, status: updated.status, messageRemoved: false };
  }

  // ── Wellness Event RSVPs ───────────────────────────────────────────────────
  static async getEventRsvps(userId: string) {
    const [grouped, mine] = await Promise.all([
      prisma.eventRsvp.groupBy({
        by: ['eventId'],
        _count: { eventId: true },
      }),
      prisma.eventRsvp.findMany({
        where: { userId },
        select: { eventId: true, ticketCode: true },
      }),
    ]);

    const counts: Record<string, number> = {};
    grouped.forEach((g) => {
      counts[g.eventId] = g._count.eventId;
    });

    const myPasses: Record<string, string> = {};
    mine.forEach((m) => {
      if (m.ticketCode) {
        myPasses[m.eventId] = m.ticketCode;
      }
    });

    return {
      counts,
      myEventIds: mine.map((m) => m.eventId),
      myPasses,
    };
  }

  static async toggleEventRsvp(
    userId: string,
    eventId: string,
    eventTitle?: string,
    eventDateStr?: string,
    clientTicketCode?: string
  ) {
    const existing = await prisma.eventRsvp.findUnique({
      where: { userId_eventId: { userId, eventId } },
    });

    let isGoing = false;
    let ticketCode: string | null = null;
    if (existing) {
      await prisma.eventRsvp.delete({ where: { id: existing.id } });
      isGoing = false;
    } else {
      const cleanId = eventId.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'EV';
      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
      ticketCode = clientTicketCode && clientTicketCode.length <= 32 ? clientTicketCode : `MB-${cleanId}-${rand}`;
      await prisma.eventRsvp.create({ data: { userId, eventId, ticketCode } });
      isGoing = true;
    }

    // Fire-and-forget RSVP confirmation push to the user themselves
    if (isGoing && eventTitle) {
      notifyRsvpConfirmed(userId, eventTitle, eventDateStr || '').catch(() => {});
    }

    const rsvpCount = await prisma.eventRsvp.count({ where: { eventId } });
    return { eventId, isGoing, rsvpCount, ticketCode };
  }

  // ── Community Stories (cross-user, age-cohort scoped, safety-filtered) ──
  static async listStories(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ageBand: true },
    });

    const where = user?.ageBand
      ? { OR: [{ ageBand: user.ageBand }, { ageBand: null }] }
      : { ageBand: null };

    const rows = await prisma.story.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        authorEmoji: true,
        location: true,
        title: true,
        excerpt: true,
        tag: true,
        category: true,
        likes: true,
        createdAt: true,
      },
    });

    return rows.map((r) => ({
      id: r.id,
      authorName: 'Anonymous',
      authorEmoji: r.authorEmoji || '🌊',
      location: r.location || 'Community Sanctuary',
      title: r.title,
      excerpt: r.excerpt,
      tag: r.tag,
      category: r.category,
      likes: r.likes,
      reflections: [],
      isLiked: false,
      isSaved: false,
      createdAt: r.createdAt,
    }));
  }

  static async createStory(userId: string, input: CreateStoryInput) {
    assertCommunityContentSafe(`${input.title} ${input.excerpt}`);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { ageBand: true, city: true },
    });

    const cleanLocation =
      input.location?.trim() ||
      (user?.city ? `${user.city} · Just now` : 'Your Sanctuary · Just now');

    const created = await prisma.story.create({
      data: {
        userId,
        authorName: 'Anonymous',
        authorEmoji: '🌊',
        location: cleanLocation,
        title: input.title,
        excerpt: input.excerpt,
        tag: input.tag,
        category: input.category,
        ageBand: user?.ageBand ?? null,
        likes: 1,
      },
    });

    return {
      id: created.id,
      authorName: 'Anonymous',
      authorEmoji: created.authorEmoji,
      location: created.location,
      title: created.title,
      excerpt: created.excerpt,
      tag: created.tag,
      category: created.category,
      likes: created.likes,
      reflections: [],
      isLiked: true,
      isSaved: false,
      createdAt: created.createdAt,
    };
  }

  static async likeStory(storyId: string) {
    const existing = await prisma.story.findUnique({
      where: { id: storyId },
      select: { id: true },
    });
    if (!existing) return null;

    const updated = await prisma.story.update({
      where: { id: storyId },
      data: { likes: { increment: 1 } },
      select: { id: true, likes: true },
    });
    return updated;
  }
}
