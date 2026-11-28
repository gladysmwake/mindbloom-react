import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { TokenPayload } from '../types/index.js';
import { ResponseUtil } from '../utils/response.js';

/**
 * JWT authentication middleware.
 *
 * Reads the access token from either:
 * - `Authorization: Bearer <token>` header (all standard routes)
 * - `?token=<token>` query param (SSE /stream endpoints only — EventSource can't set headers)
 *
 * Verifies the token with HS256 and populates `req.user` with the decoded payload.
 * Returns 401 if the token is missing, expired, or invalid.
 */
export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const queryToken =
    typeof req.query?.token === 'string' && req.path.endsWith('/stream')
      ? req.query.token
      : null;

  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : queryToken;

  if (!token) {
    return ResponseUtil.error(res, 'Authentication required. Please step in first.', 401, null, 'AUTH_REQUIRED');
  }

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as TokenPayload;
    req.user = decoded;
    next();
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      return ResponseUtil.error(res, 'Session expired. Please refresh your token.', 401, null, 'TOKEN_EXPIRED');
    }
    return ResponseUtil.error(res, 'Invalid token. Step away for a moment and sign back in.', 401, null, 'INVALID_TOKEN');
  }
};
