import { Prisma, UploadStatus, VerificationStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';

export const photosRepository = {
  async findWorkerAssignment(userId: string, activityId: string, satkerCode: string) {
    return prisma.activityAssignment.findFirst({
      where: {
        userId,
        activityId,
        revokedAt: null,
        activity: { satkerCode, deletedAt: null },
      },
      include: { activity: true },
    });
  },

  async findById(id: string) {
    return prisma.photo.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, googleEmail: true, mitraId: true, satkerCode: true } },
        activity: { select: { id: true, activityCode: true, name: true, satkerCode: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, googleEmail: true } },
          },
          orderBy: { reviewedAt: 'desc' },
        },
      },
    });
  },

  async findAdminPhotoById(id: string, satkerCode: string) {
    return prisma.photo.findFirst({
      where: {
        id,
        activity: { satkerCode, deletedAt: null },
      },
      include: {
        user: { select: { id: true, name: true, googleEmail: true, mitraId: true, satkerCode: true } },
        activity: { select: { id: true, activityCode: true, name: true, satkerCode: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, googleEmail: true } },
          },
          orderBy: { reviewedAt: 'desc' },
        },
      },
    });
  },

  async upsertInitiatedPhoto(data: {
    id: string;
    userId: string;
    activityId: string;
    originalKey: string;
    watermarkedKey: string;
    latitude: number;
    longitude: number;
    gpsAccuracy: number;
    capturedAt: Date;
    deviceTimezone: string;
    deviceIdentifier: string;
    fileHash: string;
    fileSize: number;
    mimeType: string;
    metadata: Prisma.InputJsonValue;
  }) {
    return prisma.photo.upsert({
      where: { id: data.id },
      create: {
        ...data,
        uploadStatus: 'initiated',
        verificationStatus: 'pending',
      },
      update: {
        originalKey: data.originalKey,
        watermarkedKey: data.watermarkedKey,
        latitude: data.latitude,
        longitude: data.longitude,
        gpsAccuracy: data.gpsAccuracy,
        capturedAt: data.capturedAt,
        deviceTimezone: data.deviceTimezone,
        deviceIdentifier: data.deviceIdentifier,
        fileHash: data.fileHash,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        metadata: data.metadata,
        uploadStatus: 'initiated',
      },
    });
  },

  async markUploaded(id: string) {
    return prisma.photo.update({
      where: { id },
      data: {
        uploadStatus: 'uploaded',
        serverReceivedAt: new Date(),
      },
      include: {
        user: { select: { id: true, name: true, googleEmail: true, mitraId: true } },
        activity: { select: { id: true, activityCode: true, name: true, satkerCode: true } },
      },
    });
  },

  async listWorkerPhotos(userId: string, activityId?: string) {
    return prisma.photo.findMany({
      where: {
        userId,
        ...(activityId ? { activityId } : {}),
      },
      include: {
        activity: { select: { id: true, activityCode: true, name: true } },
        reviews: { orderBy: { reviewedAt: 'desc' }, take: 1 },
      },
      orderBy: { capturedAt: 'desc' },
    });
  },

  async getWorkerSyncSummary(userId: string) {
    const [grouped, latestBatches] = await Promise.all([
      prisma.photo.groupBy({
        by: ['uploadStatus'],
        where: { userId },
        _count: { _all: true },
      }),
      prisma.syncBatch.findMany({
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 10,
      }),
    ]);
    return { grouped, latestBatches };
  },

  async recordSyncSuccess(userId: string) {
    return prisma.syncBatch.create({
      data: {
        userId,
        totalItems: 1,
        successItems: 1,
        failedItems: 0,
        status: 'completed',
        completedAt: new Date(),
      },
    });
  },

  async listAdminPhotos(params: {
    satkerCode: string;
    activityId?: string;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    uploadStatus?: UploadStatus;
    verificationStatus?: VerificationStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (params.dateFrom) dateFilter.gte = new Date(`${params.dateFrom}T00:00:00.000Z`);
    if (params.dateTo) dateFilter.lte = new Date(`${params.dateTo}T23:59:59.999Z`);

    const where: Prisma.PhotoWhereInput = {
      activity: { satkerCode: params.satkerCode, deletedAt: null },
      ...(params.activityId ? { activityId: params.activityId } : {}),
      ...(params.userId ? { userId: params.userId } : {}),
      ...(params.uploadStatus ? { uploadStatus: params.uploadStatus } : {}),
      ...(params.verificationStatus ? { verificationStatus: params.verificationStatus } : {}),
      ...(params.dateFrom || params.dateTo ? { capturedAt: dateFilter } : {}),
      ...(params.search
        ? {
            OR: [
              { user: { name: { contains: params.search, mode: 'insensitive' } } },
              { activity: { name: { contains: params.search, mode: 'insensitive' } } },
              { activity: { activityCode: { contains: params.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.photo.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, googleEmail: true, mitraId: true } },
          activity: { select: { id: true, activityCode: true, name: true } },
          reviews: {
            include: { reviewer: { select: { id: true, name: true } } },
            orderBy: { reviewedAt: 'desc' },
            take: 1,
          },
        },
        orderBy: { capturedAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.photo.count({ where }),
    ]);

    return { items, total };
  },

  async listMapPoints(params: {
    satkerCode: string;
    activityId?: string;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    verificationStatus?: VerificationStatus;
  }) {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (params.dateFrom) dateFilter.gte = new Date(`${params.dateFrom}T00:00:00.000Z`);
    if (params.dateTo) dateFilter.lte = new Date(`${params.dateTo}T23:59:59.999Z`);

    return prisma.photo.findMany({
      where: {
        uploadStatus: 'uploaded',
        activity: { satkerCode: params.satkerCode, deletedAt: null },
        ...(params.activityId ? { activityId: params.activityId } : {}),
        ...(params.userId ? { userId: params.userId } : {}),
        ...(params.verificationStatus ? { verificationStatus: params.verificationStatus } : {}),
        ...(params.dateFrom || params.dateTo ? { capturedAt: dateFilter } : {}),
      },
      include: {
        user: { select: { id: true, name: true, mitraId: true } },
        activity: { select: { id: true, activityCode: true, name: true } },
      },
      orderBy: { capturedAt: 'desc' },
      take: 500,
    });
  },
};
