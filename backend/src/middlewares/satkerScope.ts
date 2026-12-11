import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/response';

/**
 * Menegakkan isolasi Satker Code sesuai Constitution 2.3.
 * Melarang akses lintas satker apabila request query/body menyertakan satkerCode berbeda.
 */
export function enforceSatkerScope(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || !req.user.satkerCode) {
    next(new AppError(403, 'SATKER_REQUIRED', 'Akun tidak memiliki cakupan Satker'));
    return;
  }

  const requestedSatker =
    (typeof req.query.satkerCode === 'string' && req.query.satkerCode.trim()) ||
    (req.body && typeof req.body.satkerCode === 'string' && req.body.satkerCode.trim()) ||
    null;

  if (requestedSatker && requestedSatker !== req.user.satkerCode) {
    next(
      new AppError(
        403,
        'SATKER_SCOPE_VIOLATION',
        `Akses ditolak: Anda hanya berwenang untuk Satker ${req.user.satkerCode}`,
      ),
    );
    return;
  }

  next();
}
