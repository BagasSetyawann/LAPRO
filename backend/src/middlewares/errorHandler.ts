import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError, sendError } from '../utils/response';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Input tidak sesuai skema',
      err.flatten().fieldErrors,
    );
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      sendError(res, 409, 'DUPLICATE_RECORD', 'Data duplikat melanggar constraint unik');
      return;
    }
    if (err.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'Data tidak ditemukan');
      return;
    }
  }

  console.error('Unhandled backend error:', err);
  sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'Terjadi kesalahan internal pada server');
}
