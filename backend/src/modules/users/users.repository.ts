import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma';

export const usersRepository = {
  async list(params: {
    satkerCode: string;
    role?: UserRole;
    isActive?: boolean;
    search?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.UserWhereInput = {
      satkerCode: params.satkerCode,
      deletedAt: null,
      ...(params.role ? { role: params.role } : {}),
      ...(params.isActive !== undefined ? { isActive: params.isActive } : {}),
      ...(params.search
        ? {
            OR: [
              { name: { contains: params.search, mode: 'insensitive' } },
              { googleEmail: { contains: params.search, mode: 'insensitive' } },
              { username: { contains: params.search, mode: 'insensitive' } },
              { mitraId: { contains: params.search, mode: 'insensitive' } },
              { honorSheetName: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          _count: {
            select: {
              assignments: { where: { revokedAt: null } },
              photos: { where: { uploadStatus: 'uploaded' } },
            },
          },
        },
        orderBy: [{ role: 'asc' }, { name: 'asc' }],
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total };
  },

  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { googleEmail: email.toLowerCase() } });
  },

  async findByUsername(username: string) {
    return prisma.user.findFirst({
      where: { username: { equals: username.trim().toLowerCase(), mode: 'insensitive' } },
    });
  },

  async findByIdInSatker(id: string, satkerCode: string) {
    return prisma.user.findFirst({ where: { id, satkerCode, deletedAt: null } });
  },

  async create(data: {
    googleEmail: string;
    username: string | null;
    passwordHash: string | null;
    name: string;
    role: UserRole;
    mitraId: string | null;
    honorSheetName: string | null;
    satkerCode: string;
    isActive: boolean;
  }) {
    return prisma.user.create({ data });
  },

  async update(
    id: string,
    data: Partial<{
      name: string;
      mitraId: string | null;
      honorSheetName: string | null;
      username: string | null;
      passwordHash: string | null;
      role: UserRole;
      isActive: boolean;
    }>,
  ) {
    return prisma.user.update({ where: { id }, data });
  },

  async revokeAllSessions(userId: string) {
    await prisma.deviceSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
