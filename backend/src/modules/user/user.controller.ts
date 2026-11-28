import { Request, Response } from 'express';
import { UserService } from './user.service.js';
import { ResponseUtil } from '../../utils/response.js';
import { getErrorDetails } from '../../utils/errors.js';

export class UserController {
  static async getMe(req: Request, res: Response) {
    try {
      const user = await UserService.getProfile(req.user!.userId);
      return ResponseUtil.success(res, user);
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 404);
    }
  }

  static async updateProfile(req: Request, res: Response) {
    try {
      const updated = await UserService.updateProfile(req.user!.userId, req.body);
      return ResponseUtil.success(res, updated, 'Profile updated successfully.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async updateDiscreetPrivacy(req: Request, res: Response) {
    try {
      const updated = await UserService.updateDiscreetPrivacy(req.user!.userId, req.body);
      return ResponseUtil.success(res, updated, 'Discreet privacy settings saved.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }

  static async verifyPin(req: Request, res: Response) {
    try {
      await UserService.verifyPin(req.user!.userId, req.body.pin);
      return ResponseUtil.success(res, { verified: true }, 'PIN verified.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 401);
    }
  }

  /** Store or clear a device push token for the authenticated user */
  static async savePushToken(req: Request, res: Response) {
    try {
      const { token } = req.body as { token?: string };
      await UserService.savePushToken(req.user!.userId, token || null);
      return ResponseUtil.success(res, {}, 'Push token saved.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }
}
