import express, { NextFunction, Request, Response, Router } from 'express';
import {
  getObjectBuffer,
  putObjectBuffer,
  verifyLocalPresignedSignature,
} from '../../config/s3';
import { AppError, sendSuccess } from '../../utils/response';

const router = Router();

function validatePresignedQuery(req: Request, expectedOp: 'put' | 'get') {
  const op = String(req.query.op || '');
  const key = String(req.query.key || '');
  const exp = Number(req.query.exp || '0');
  const ct = String(req.query.ct || 'application/octet-stream');
  const sig = String(req.query.sig || '');

  if (op !== expectedOp || !key || !sig) {
    throw new AppError(400, 'INVALID_PRESIGNED_PARAMS', 'Parameter presigned URL tidak lengkap');
  }

  const valid = verifyLocalPresignedSignature(expectedOp, key, exp, ct, sig);
  if (!valid) {
    throw new AppError(403, 'INVALID_OR_EXPIRED_URL', 'Presigned URL tidak valid atau sudah kedaluwarsa');
  }

  return { key, ct };
}

router.put(
  '/presigned',
  express.raw({ type: '*/*', limit: '25mb' }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { key, ct } = validatePresignedQuery(req, 'put');
      const body = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? '');
      if (body.length === 0) {
        throw new AppError(400, 'EMPTY_UPLOAD_BODY', 'Berkas unggahan kosong');
      }

      await putObjectBuffer(key, body, ct);
      sendSuccess(res, { key, size: body.length });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/presigned', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { key } = validatePresignedQuery(req, 'get');
    const buffer = await getObjectBuffer(key);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).send(buffer);
  } catch (err) {
    next(new AppError(404, 'OBJECT_NOT_FOUND', 'Berkas tidak ditemukan pada private storage'));
  }
});

export const storageRoutes = router;
