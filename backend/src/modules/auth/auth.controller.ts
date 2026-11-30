import { NextFunction, Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { ResponseUtil } from '../../utils/response.js';
import { getErrorDetails } from '../../utils/errors.js';

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const result = await AuthService.register(req.body);
      return ResponseUtil.success(res, result, 'Karibu MindBloom! Your sanctuary is ready.', 201);
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, undefined, code);
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const result = await AuthService.login(req.body);
      return ResponseUtil.success(res, result, 'Welcome back to your sanctuary.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 401, undefined, code);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body;
      const tokens = await AuthService.refreshTokens(refreshToken);
      return ResponseUtil.success(res, tokens, 'Session refreshed.');
    } catch (err: unknown) {
      const details = getErrorDetails(err);
      if (details.statusCode === 401) {
        return ResponseUtil.error(res, details.message, 401, undefined, details.code);
      }
      return next(err);
    }
  }

  static async sendOtp(req: Request, res: Response) {
    try {
      const result = await AuthService.sendOtp(req.body);
      return ResponseUtil.success(res, result, 'If that contact is valid, a 6-digit code has been sent.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, undefined, code);
    }
  }

  static async verifyOtp(req: Request, res: Response) {
    try {
      const result = await AuthService.verifyOtp(req.body);
      return ResponseUtil.success(res, result, 'Verification successful.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, undefined, code);
    }
  }

  static async resetPassword(req: Request, res: Response) {
    try {
      const result = await AuthService.resetPassword(req.body);
      return ResponseUtil.success(res, result, 'Password updated. You can now sign in.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 400, undefined, code);
    }
  }

  static async googleAuth(req: Request, res: Response) {
    try {
      const result = await AuthService.googleAuth(req.body);
      return ResponseUtil.success(res, result, 'Welcome to your sanctuary.');
    } catch (err: unknown) {
      const { message, statusCode, code } = getErrorDetails(err);
      return ResponseUtil.error(res, message, statusCode || 401, undefined, code);
    }
  }

  static async logout(req: Request, res: Response) {
    try {
      if (req.user?.userId) {
        await AuthService.logout(req.user.userId);
      }
      return ResponseUtil.success(res, null, 'Stepped away safely. See you soon.');
    } catch (err: unknown) {
      return ResponseUtil.error(res, getErrorDetails(err).message, 400);
    }
  }
}
