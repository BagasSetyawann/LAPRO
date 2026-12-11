import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from '../utils/response';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Token autentikasi tidak ditemukan');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Token autentikasi kosong');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Token tidak valid atau kedaluwarsa');
    }

    const session = await prisma.deviceSession.findUnique({
      where: { id: payload.sessionId },
      include: { user: true },
    });

    if (!session || session.revokedAt !== null) {
      throw new AppError(401, 'SESSION_REVOKED', 'Sesi perangkat telah dicabut');
    }

    if (!session.user || session.user.deletedAt !== null || !session.user.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun tidak aktif atau dinonaktifkan oleh admin');
    }

    await prisma.deviceSession.update({
      where: { id: session.id },
      data: { lastActiveAt: new Date() },
    });

    req.user = {
      id: session.user.id,
      sessionId: session.id,
      role: session.user.role,
      satkerCode: session.user.satkerCode,
      email: session.user.googleEmail,
      name: session.user.name,
    };

    next();
  } catch (err) {
    next(err);
  }
}
