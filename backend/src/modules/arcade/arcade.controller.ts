import { Request, Response } from 'express';
import { ArcadeService } from './arcade.service.js';
import { ResponseUtil } from '../../utils/response.js';
import { getErrorDetails } from '../../utils/errors.js';
import { parsePagination } from '../../utils/pagination.js';

export class ArcadeController {
  static async getCatalog(req: Request, res: Response) {
    try {
      const catalog = await ArcadeService.getCatalogForUser(req.user!.userId);
      return ResponseUtil.success(res, catalog, 'Tailored game catalog retrieved.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getActiveSessions(req: Request, res: Response) {
    try {
      const { page, per_page } = parsePagination(req);
      const sessions = await ArcadeService.getActiveSessions(req.user!.userId, page, per_page);
      return ResponseUtil.success(res, sessions);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async saveState(req: Request, res: Response) {
    try {
      const session = await ArcadeService.saveGameState(req.user!.userId, req.body);
      return ResponseUtil.success(res, session, 'Game progress checkpoint saved.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async updateSession(req: Request, res: Response) {
    try {
      const session = await ArcadeService.updateSession(
        req.user!.userId,
        req.params.gameId as string,
        req.body
      );
      if (!session) {
        return ResponseUtil.error(res, 'Game session not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, session, 'Game session updated.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async dismissSession(req: Request, res: Response) {
    try {
      const deleted = await ArcadeService.dismissSession(req.user!.userId, req.params.gameId as string);
      if (!deleted) {
        return ResponseUtil.error(res, 'Game session not found.', 404, null, 'NOT_FOUND');
      }
      return ResponseUtil.success(res, null, 'Game card dismissed from paused shelf.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getFavourites(req: Request, res: Response) {
    try {
      const favourites = await ArcadeService.getFavourites(req.user!.userId);
      return ResponseUtil.success(res, favourites);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async toggleFavourite(req: Request, res: Response) {
    try {
      const result = await ArcadeService.toggleFavourite(req.user!.userId, req.body.gameId);
      return ResponseUtil.success(res, result);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async getPublicGames(_req: Request, res: Response) {
    try {
      const games = await ArcadeService.getPublicBrowserGames();
      return ResponseUtil.success(res, games);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }
}
