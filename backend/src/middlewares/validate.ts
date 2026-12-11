import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../utils/response';

export function validateBody<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Payload permintaan tidak valid',
          result.error.flatten().fieldErrors,
        ),
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Parameter query tidak valid',
          result.error.flatten().fieldErrors,
        ),
      );
      return;
    }
    req.query = result.data as unknown as Request['query'];
    next();
  };
}
