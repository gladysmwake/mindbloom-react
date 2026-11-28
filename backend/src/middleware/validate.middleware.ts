import { Request, Response, NextFunction } from 'express';
import { ZodTypeAny, ZodError } from 'zod';
import { ResponseUtil } from '../utils/response.js';

export const validateRequest = (schema: ZodTypeAny) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.issues.map((e) => ({
          field: e.path.join('.').replace(/^body\./, ''),
          message: e.message,
        }));
        return ResponseUtil.error(res, 'Please check your inputs and try again.', 422, issues, 'VALIDATION_ERROR');
      }
      next(error);
    }
  };
};
