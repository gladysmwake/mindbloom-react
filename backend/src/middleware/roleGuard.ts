import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../types/index.js';
import { ResponseUtil } from '../utils/response.js';

export const roleGuard = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return ResponseUtil.error(res, 'Unauthorized', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      return ResponseUtil.error(res, 'You do not have access to this sanctuary room.', 403, null, 'FORBIDDEN');
    }

    next();
  };
};
