import { Request, Response } from 'express';
import { JournalService } from './journal.service.js';
import { ResponseUtil } from '../../utils/response.js';
import { getErrorDetails } from '../../utils/errors.js';
import { parsePagination } from '../../utils/pagination.js';

export class JournalController {
  static async logMood(req: Request, res: Response) {
    try {
      const checkIn = await JournalService.logMood(req.user!.userId, req.body);
      return ResponseUtil.success(res, checkIn, 'Thank you for checking in with yourself.', 201);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getMoodHistory(req: Request, res: Response) {
    try {
      const { page, per_page } = parsePagination(req);
      const history = await JournalService.getMoodHistory(req.user!.userId, page, per_page);
      return ResponseUtil.success(res, history);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getMoodById(req: Request, res: Response) {
    try {
      const entry = await JournalService.getMoodById(req.user!.userId, req.params.id as string);
      if (!entry) {
        return ResponseUtil.error(res, 'Mood check-in not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, entry);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async updateMood(req: Request, res: Response) {
    try {
      const updated = await JournalService.updateMood(req.user!.userId, req.params.id as string, req.body);
      if (!updated) {
        return ResponseUtil.error(res, 'Mood check-in not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, updated, 'Mood check-in updated.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async deleteMood(req: Request, res: Response) {
    try {
      const deleted = await JournalService.deleteMood(req.user!.userId, req.params.id as string);
      if (!deleted) {
        return ResponseUtil.error(res, 'Mood check-in not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, null, 'Mood check-in deleted.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getResearchInsights(_req: Request, res: Response) {
    try {
      const insights = await JournalService.getAnonymizedResearchInsights();
      return ResponseUtil.success(res, insights, 'Anonymized population insights retrieved.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }
}
