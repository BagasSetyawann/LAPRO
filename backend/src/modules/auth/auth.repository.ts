import { DeviceSession, Prisma, User } from '@prisma/client';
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

  async findByLoginIdentifier(identifier: string): Promise<User | null> {
    const cleaned = identifier.trim();
    return prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [
          { username: { equals: cleaned, mode: 'insensitive' } },
          { mitraId: { equals: cleaned, mode: 'insensitive' } },
          { googleEmail: { equals: cleaned.toLowerCase(), mode: 'insensitive' } },
        ],
      },
    });
  },

  async saveMobileAuthAttempt(params: {
    attemptHash: string;
    payloadJson: Prisma.InputJsonValue;
    expiresAt: Date;
  }) {
    return prisma.mobileAuthAttempt.upsert({
      where: { attemptHash: params.attemptHash },
      update: {
        payloadJson: params.payloadJson,
        expiresAt: params.expiresAt,
        consumedAt: null,
      },
      create: {
        attemptHash: params.attemptHash,
        payloadJson: params.payloadJson,
        expiresAt: params.expiresAt,
      },
    });
  },

  async findMobileAuthAttempt(attemptHash: string) {
    return prisma.mobileAuthAttempt.findUnique({ where: { attemptHash } });
  },

  async consumeMobileAuthAttempt(id: string) {
    return prisma.mobileAuthAttempt.update({
      where: { id },
      data: {
        consumedAt: new Date(),
        payloadJson: Prisma.DbNull,
      },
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
