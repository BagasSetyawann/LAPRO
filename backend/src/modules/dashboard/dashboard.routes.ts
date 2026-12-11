import { NextFunction, Request, Response, Router } from 'express';
import { prisma } from '../../config/prisma';
import { getPresignedGetUrl } from '../../config/s3';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/role';
import { enforceSatkerScope } from '../../middlewares/satkerScope';
import { sendSuccess } from '../../utils/response';

const router = Router();
router.use(authenticate, requireRole('admin_kabupaten'), enforceSatkerScope);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const satkerCode = req.user!.satkerCode;

    const [
      totalActivities,
      activeActivities,
      totalRegisteredWorkers,
      assignedWorkerRows,
      totalUploadedPhotos,
      pendingReviewPhotos,
      acceptedPhotos,
      rejectedPhotos,
      recentPhotos,
      activityBreakdown,
    ] = await Promise.all([
      prisma.activity.count({ where: { satkerCode, deletedAt: null } }),
      prisma.activity.count({ where: { satkerCode, status: 'active', deletedAt: null } }),
      prisma.user.count({
        where: { satkerCode, role: 'field_worker', deletedAt: null },
      }),
      prisma.activityAssignment.findMany({
        where: {
          revokedAt: null,
          activity: { satkerCode, deletedAt: null },
        },
        distinct: ['userId'],
        select: { userId: true },
      }),
      prisma.photo.count({
        where: { uploadStatus: 'uploaded', activity: { satkerCode, deletedAt: null } },
      }),
      prisma.photo.count({
        where: {
          uploadStatus: 'uploaded',
          verificationStatus: 'pending',
          activity: { satkerCode, deletedAt: null },
        },
      }),
      prisma.photo.count({
        where: {
          uploadStatus: 'uploaded',
          verificationStatus: 'accepted',
          activity: { satkerCode, deletedAt: null },
        },
      }),
      prisma.photo.count({
        where: {
          uploadStatus: 'uploaded',
          verificationStatus: 'rejected',
          activity: { satkerCode, deletedAt: null },
        },
      }),
      prisma.photo.findMany({
        where: { uploadStatus: 'uploaded', activity: { satkerCode, deletedAt: null } },
        include: {
          user: { select: { id: true, name: true, mitraId: true } },
          activity: { select: { id: true, activityCode: true, name: true } },
        },
        orderBy: { capturedAt: 'desc' },
        take: 6,
      }),
      prisma.activity.findMany({
        where: { satkerCode, deletedAt: null },
        include: {
          _count: {
            select: {
              assignments: { where: { revokedAt: null } },
              photos: { where: { uploadStatus: 'uploaded' } },
            },
          },
        },
        orderBy: { startDate: 'desc' },
        take: 6,
      }),
    ]);

    const recentWithUrls = await Promise.all(
      recentPhotos.map(async (p) => ({
        id: p.id,
        activityCode: p.activity.activityCode,
        activityName: p.activity.name,
        workerName: p.user.name,
        mitraId: p.user.mitraId,
        capturedAt: p.capturedAt,
        latitude: p.latitude,
        longitude: p.longitude,
        gpsAccuracy: p.gpsAccuracy,
        verificationStatus: p.verificationStatus,
        thumbnailUrl: await getPresignedGetUrl(p.thumbnailKey || p.watermarkedKey),
      })),
    );

    sendSuccess(res, {
      kpis: {
        totalActivities,
        activeActivities,
        totalRegisteredWorkers,
        assignedWorkers: assignedWorkerRows.length,
        totalUploadedPhotos,
        pendingReviewPhotos,
        acceptedPhotos,
        rejectedPhotos,
      },
      recentPhotos: recentWithUrls,
      activities: activityBreakdown.map((a) => ({
        id: a.id,
        activityCode: a.activityCode,
        name: a.name,
        status: a.status,
        startDate: a.startDate.toISOString().slice(0, 10),
        endDate: a.endDate.toISOString().slice(0, 10),
        workerCount: a._count.assignments,
        photoCount: a._count.photos,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export const dashboardRoutes = router;
