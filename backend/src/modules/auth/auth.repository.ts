import { DeviceSession, User } from '@prisma/client';
import { prisma } from '../../config/prisma';

export const authRepository = {
  async findActiveByGoogleSubOrEmail(googleSub: string | null, email: string): Promise<User | null> {
    if (googleSub) {
      const bySub = await prisma.user.findFirst({
        where: { googleSub, deletedAt: null },
      });
      if (bySub) return bySub;
    }

    return prisma.user.findFirst({
      where: { googleEmail: email.toLowerCase(), deletedAt: null },
    });
  },

  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: { googleEmail: email.toLowerCase(), deletedAt: null },
    });
  },

  async bindGoogleSub(userId: string, googleSub: string): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: { googleSub },
    });
  },

  async createSession(params: {
    userId: string;
    refreshTokenHash: string;
    deviceIdentifier: string;
    deviceName: string;
    platform: string;
  }): Promise<DeviceSession> {
    return prisma.deviceSession.create({
      data: {
        userId: params.userId,
        refreshTokenHash: params.refreshTokenHash,
        deviceIdentifier: params.deviceIdentifier,
        deviceName: params.deviceName,
        platform: params.platform,
      },
    });
  },

  async findValidSessionByHash(refreshTokenHash: string): Promise<(DeviceSession & { user: User }) | null> {
    return prisma.deviceSession.findFirst({
      where: { refreshTokenHash, revokedAt: null },
      include: { user: true },
    });
  },

  async rotateSessionRefreshHash(sessionId: string, refreshTokenHash: string): Promise<void> {
    await prisma.deviceSession.update({
      where: { id: sessionId },
      data: { refreshTokenHash, lastActiveAt: new Date() },
    });
  },

  async revokeSession(sessionId: string): Promise<void> {
    await prisma.deviceSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  },

  async findUserById(userId: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
    });
  },

  async listDevUsers(): Promise<Pick<User, 'id' | 'googleEmail' | 'name' | 'role' | 'satkerCode' | 'mitraId'>[]> {
    return prisma.user.findMany({
      where: { deletedAt: null, isActive: true },
      select: {
        id: true,
        googleEmail: true,
        name: true,
        role: true,
        satkerCode: true,
        mitraId: true,
      },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      take: 10,
    });
  },
};
