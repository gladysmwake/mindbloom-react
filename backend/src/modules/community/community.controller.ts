import { Request, Response } from 'express';
import { CommunityService } from './community.service.js';
import { ResponseUtil } from '../../utils/response.js';
import { getErrorDetails } from '../../utils/errors.js';
import { parsePagination } from '../../utils/pagination.js';
import { subscribeToCircleStream } from '../../services/circleStream.service.js';

export class CommunityController {
  // ── Baraza Spaces (cohort-scoped) ──────────────────────────────────────────
  static async listSpaces(req: Request, res: Response) {
    try {
      const spaces = await CommunityService.listSpaces(req.user!.userId);
      return ResponseUtil.success(res, spaces);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getSpace(req: Request, res: Response) {
    try {
      const space = await CommunityService.getSpace(req.user!.userId, req.params.spaceId as string);
      if (!space) return ResponseUtil.error(res, 'Space not found.', 404, null, 'NOT_FOUND');
      return ResponseUtil.success(res, space);
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, null, code);
    }
  }

  static async joinCircle(req: Request, res: Response) {
    try {
      const result = await CommunityService.joinCircleWithOverflow(
        req.user!.userId,
        req.params.spaceId as string
      );
      return ResponseUtil.success(res, result, result.overflowed ? 'Joined overflow circle.' : 'Joined circle.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, null, code);
    }
  }

  static async leaveCircle(req: Request, res: Response) {
    try {
      const result = await CommunityService.leaveCircle(
        req.user!.userId,
        req.params.spaceId as string
      );
      return ResponseUtil.success(res, result, 'You have left the circle.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, null, code);
    }
  }

  // ── Small Wins ─────────────────────────────────────────────────────────────
  static async listSmallWins(req: Request, res: Response) {
    try {
      const { page, per_page } = parsePagination(req);
      const wins = await CommunityService.listSmallWins(req.user!.userId, page, per_page);
      return ResponseUtil.success(res, wins);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async createSmallWin(req: Request, res: Response) {
    try {
      const win = await CommunityService.createSmallWin(req.user!.userId, req.body);
      return ResponseUtil.success(res, win, 'Small win celebrated and saved.', 201);
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, null, code);
    }
  }

  static async cheerSmallWin(req: Request, res: Response) {
    try {
      const win = await CommunityService.cheerSmallWin(req.user!.userId, req.params.id as string);
      if (!win) {
        return ResponseUtil.error(res, 'Small win not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, win, 'Cheer added!');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  // ── Baraza Circle Chat ─────────────────────────────────────────────────────
  static async listCircleMessages(req: Request, res: Response) {
    try {
      const { page, per_page } = parsePagination(req, 30, 50);
      const data = await CommunityService.listCircleMessages(
        req.user!.userId,
        req.params.circleId as string,
        page,
        per_page
      );
      return ResponseUtil.success(res, data);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async createCircleMessage(req: Request, res: Response) {
    try {
      const msg = await CommunityService.createCircleMessage(
        req.user!.userId,
        req.user!.nickname,
        req.params.circleId as string,
        req.body
      );
      return ResponseUtil.success(res, msg, 'Message shared with circle.', 201);
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, null, code);
    }
  }

  static async updateCircleMessage(req: Request, res: Response) {
    try {
      const msg = await CommunityService.updateCircleMessage(
        req.user!.userId,
        req.params.circleId as string,
        req.params.msgId as string,
        req.body
      );
      if (!msg) {
        return ResponseUtil.error(res, 'Message not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, msg, 'Message updated.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, null, code);
    }
  }

  static async deleteCircleMessage(req: Request, res: Response) {
    try {
      const deleted = await CommunityService.deleteCircleMessage(
        req.user!.userId,
        req.params.circleId as string,
        req.params.msgId as string
      );
      if (!deleted) {
        return ResponseUtil.error(res, 'Message not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, null, 'Message released.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async reactToCircleMessage(req: Request, res: Response) {
    try {
      const msg = await CommunityService.reactToCircleMessage(
        req.user!.userId,
        req.params.circleId as string,
        req.params.msgId as string,
        req.body
      );
      if (!msg) {
        return ResponseUtil.error(res, 'Message not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, msg);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static streamCircleMessages(req: Request, res: Response) {
    const circleId = req.params.circleId as string;
    const unsubscribe = subscribeToCircleStream(circleId, res);
    req.on('close', unsubscribe);
  }

  static async reportCircleMessage(req: Request, res: Response) {
    try {
      const result = await CommunityService.reportCircleMessage(
        req.user!.userId,
        req.params.circleId as string,
        req.params.msgId as string,
        req.body
      );
      if (!result) {
        return ResponseUtil.error(res, 'Message not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, result, 'Thank you. Our moderators will review this.', 201);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async listReports(req: Request, res: Response) {
    try {
      const { page, per_page } = parsePagination(req, 20, 50);
      const data = await CommunityService.listReports(page, per_page);
      return ResponseUtil.success(res, data);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async moderateReport(req: Request, res: Response) {
    try {
      const result = await CommunityService.moderateReport(
        req.user!.userId,
        req.params.reportId as string,
        req.body
      );
      if (!result) {
        return ResponseUtil.error(res, 'Report not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, result, 'Moderation action applied.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  // ── Event RSVPs ────────────────────────────────────────────────────────────
  static async getEventRsvps(req: Request, res: Response) {
    try {
      const data = await CommunityService.getEventRsvps(req.user!.userId);
      return ResponseUtil.success(res, data);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async toggleEventRsvp(req: Request, res: Response) {
    try {
      const { eventTitle, eventDateStr, ticketCode } = (req.body || {}) as {
        eventTitle?: string;
        eventDateStr?: string;
        ticketCode?: string;
      };
      const data = await CommunityService.toggleEventRsvp(
        req.user!.userId,
        req.params.eventId as string,
        eventTitle,
        eventDateStr,
        ticketCode
      );
      return ResponseUtil.success(res, data);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  // ── Community Stories ──────────────────────────────────────────────────────
  static async listStories(req: Request, res: Response) {
    try {
      const stories = await CommunityService.listStories(req.user!.userId);
      return ResponseUtil.success(res, stories);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async createStory(req: Request, res: Response) {
    try {
      const story = await CommunityService.createStory(req.user!.userId, req.body);
      return ResponseUtil.success(res, story, 'Story shared anonymously with your community.', 201);
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode ?? 400, null, code);
    }
  }

  static async likeStory(req: Request, res: Response) {
    try {
      const result = await CommunityService.likeStory(req.params.storyId as string);
      if (!result) {
        return ResponseUtil.error(res, 'Story not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, result);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }
}
