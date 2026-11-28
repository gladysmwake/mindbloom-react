import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../types/index.js';
import { ResponseUtil } from '../utils/response.js';

/**
 * Role-based access control middleware factory.
 *
 * Usage: `router.get('/admin-only', authMiddleware, roleGuard('ADMIN', 'MODERATOR'), controller)`
 *
 * Must be used AFTER `authMiddleware` (which populates req.user).
 * Returns 401 if the user is not authenticated, 403 if authenticated but insufficient role.
 *
 * @param allowedRoles - One or more UserRole values that are permitted to access the route.
 */
export const roleGuard = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // authMiddleware should always run first; this is a safety net
    if (!req.user) {
      return ResponseUtil.error(res, 'Unauthorized', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      return ResponseUtil.error(res, 'You do not have access to this sanctuary room.', 403, null, 'FORBIDDEN');
    }

    next();
  };
};
