import { ActivityStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';

export const activitiesRepository = {
  async listWorkerActivities(userId: string, satkerCode: string) {
    return prisma.activity.findMany({
      where: {
        satkerCode,
        deletedAt: null,
        assignments: {
          some: {
            userId,
            revokedAt: null,
          },
        },
      },
      include: {
        assignments: {
          where: { userId, revokedAt: null },
          select: { id: true, assignedAt: true },
        },
        _count: {
          select: {
            photos: { where: { userId, uploadStatus: 'uploaded' } },
          },
        },
      },
      orderBy: [{ startDate: 'desc' }, { name: 'asc' }],
    });
  },

  async listWorkerActivitiesInRange(
    userId: string,
    satkerCode: string,
    rangeStart: Date,
    rangeEnd: Date,
  ) {
    return prisma.activity.findMany({
      where: {
        satkerCode,
        deletedAt: null,
        startDate: { lte: rangeEnd },
        endDate: { gte: rangeStart },
        assignments: {
          some: {
            userId,
            revokedAt: null,
          },
        },
      },
      include: {
        assignments: {
          where: { userId, revokedAt: null },
          select: { id: true, assignedAt: true },
        },
        _count: {
          select: {
            photos: { where: { userId, uploadStatus: 'uploaded' } },
          },
        },
      },
      orderBy: [{ startDate: 'desc' }, { name: 'asc' }],
    });
  },

  async findWorkerActivityById(activityId: string, userId: string, satkerCode: string) {
    return prisma.activity.findFirst({
      where: {
        id: activityId,
        satkerCode,
        deletedAt: null,
        assignments: {
          some: { userId, revokedAt: null },
        },
      },
      include: {
        assignments: {
          where: { userId, revokedAt: null },
          select: { id: true, assignedAt: true },
        },
        _count: {
          select: {
            photos: { where: { userId, uploadStatus: 'uploaded' } },
          },
        },
      },
    });
  },

  async listAdminActivities(params: {
    satkerCode: string;
    status?: ActivityStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.ActivityWhereInput = {
      satkerCode: params.satkerCode,
      deletedAt: null,
      ...(params.status ? { status: params.status } : {}),
      ...(params.search
        ? {
            OR: [
              { name: { contains: params.search, mode: 'insensitive' } },
              { activityCode: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        include: {
          assignments: {
            where: { revokedAt: null },
            include: {
              user: { select: { id: true, name: true, googleEmail: true, mitraId: true, isActive: true } },
            },
          },
          _count: {
            select: {
              photos: { where: { uploadStatus: 'uploaded' } },
              assignments: { where: { revokedAt: null } },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }],
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.activity.count({ where }),
    ]);

    return { items, total };
  },

  async findAdminActivityById(activityId: string, satkerCode: string) {
    return prisma.activity.findFirst({
      where: { id: activityId, satkerCode, deletedAt: null },
      include: {
        assignments: {
          where: { revokedAt: null },
          include: {
            user: { select: { id: true, name: true, googleEmail: true, mitraId: true, isActive: true } },
          },
        },
        _count: {
          select: {
            photos: { where: { uploadStatus: 'uploaded' } },
            assignments: { where: { revokedAt: null } },
          },
        },
      },
    });
  },

  async findByCode(activityCode: string) {
    return prisma.activity.findUnique({ where: { activityCode } });
  },

  async create(data: {
    activityCode: string;
    name: string;
    description: string | null;
    startDate: Date;
    endDate: Date;
    satkerCode: string;
    status: ActivityStatus;
    createdBy: string;
  }) {
    return prisma.activity.create({ data });
  },

  async update(
    activityId: string,
    data: Partial<{
      activityCode: string;
      name: string;
      description: string | null;
      startDate: Date;
      endDate: Date;
      status: ActivityStatus;
    }>,
  ) {
    return prisma.activity.update({ where: { id: activityId }, data });
  },

  async closeActivity(activityId: string) {
    return prisma.activity.update({
      where: { id: activityId },
      data: { status: 'closed' },
    });
  },

  async findValidWorkersInSatker(userIds: string[], satkerCode: string) {
    return prisma.user.findMany({
      where: {
        id: { in: userIds },
        satkerCode,
        deletedAt: null,
      },
      select: { id: true, name: true },
    });
  },

  async getActiveAssignmentUserIds(activityId: string) {
    const rows = await prisma.activityAssignment.findMany({
      where: { activityId, revokedAt: null },
      select: { userId: true },
    });
    return new Set(rows.map((r) => r.userId));
  },

  async createAssignments(activityId: string, userIds: string[], assignedBy: string) {
    if (userIds.length === 0) return;
    await prisma.activityAssignment.createMany({
      data: userIds.map((userId) => ({
        activityId,
        userId,
        assignedBy,
      })),
    });
  },

  async revokeAssignments(activityId: string, userIds: string[]) {
    if (userIds.length === 0) return;
    await prisma.activityAssignment.updateMany({
      where: {
        activityId,
        userId: { in: userIds },
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  },
};
