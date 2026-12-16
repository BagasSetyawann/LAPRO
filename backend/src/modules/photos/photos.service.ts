import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import {
  getObjectBuffer,
  getPresignedGetUrl,
  getPresignedPutUrl,
  headObject,
  headObjectWithConsistencyRetry,
  putObjectBuffer,
} from '../../config/s3';
import { AppError } from '../../utils/response';
import { generateServerWatermarkedJpeg } from '../../utils/serverWatermark';
import { enqueueThumbnailJob } from '../../workers/thumbnailWorker';
import { photosRepository } from './photos.repository';
import {
  InitiatePhotoInput,
  ListPhotosQuery,
  MapPointsQuery,
} from './photos.schema';

async function attachPresignedUrls<
  T extends {
    originalKey: string;
    watermarkedKey: string;
    thumbnailKey: string | null;
    uploadStatus: string;
  },
>(photo: T) {
  if (photo.uploadStatus !== 'uploaded') {
    return {
      ...photo,
      originalUrl: null,
      watermarkedUrl: null,
      thumbnailUrl: null,
    };
  }

  const [originalUrl, watermarkedUrl, thumbnailUrl] = await Promise.all([
    getPresignedGetUrl(photo.originalKey),
    getPresignedGetUrl(photo.watermarkedKey),
    photo.thumbnailKey ? getPresignedGetUrl(photo.thumbnailKey) : Promise.resolve(null),
  ]);

  return {
    ...photo,
    originalUrl,
    watermarkedUrl,
    thumbnailUrl: thumbnailUrl ?? watermarkedUrl,
  };
}

export const photosService = {
  async initiateUpload(input: InitiatePhotoInput, userId: string, satkerCode: string) {
    const existing = await photosRepository.findById(input.id);
    if (existing) {
      if (existing.userId !== userId) {
        throw new AppError(409, 'PHOTO_UUID_CONFLICT', 'UUID foto sudah dimiliki oleh pengguna lain');
      }
      if (existing.uploadStatus === 'uploaded') {
        return {
          status: 'already_uploaded' as const,
          photo: await attachPresignedUrls(existing),
        };
      }
    }

    const assignment = await photosRepository.findWorkerAssignment(
      userId,
      input.activityId,
      satkerCode,
    );
    if (!assignment) {
      throw new AppError(
        403,
        'ACTIVITY_NOT_ASSIGNED',
        'Anda tidak ditugaskan pada kegiatan ini',
      );
    }

    const originalKey = `originals/${satkerCode}/${input.activityId}/${input.id}.jpg`;
    const watermarkedKey = `watermarked/${satkerCode}/${input.activityId}/${input.id}.jpg`;

    const metadata = {
      ...input.metadata,
      gpsAccuracyWarning: input.gpsAccuracy > 30,
    } as Prisma.InputJsonValue;

    const photo = await photosRepository.upsertInitiatedPhoto({
      id: input.id,
      userId,
      activityId: input.activityId,
      originalKey,
      watermarkedKey,
      latitude: input.latitude,
      longitude: input.longitude,
      gpsAccuracy: input.gpsAccuracy,
      capturedAt: new Date(input.capturedAt),
      deviceTimezone: input.deviceTimezone,
      deviceIdentifier: input.deviceIdentifier,
      fileHash: input.fileHash.toLowerCase(),
      fileSize: input.fileSize,
      mimeType: input.mimeType,
      metadata,
    });

    let originalUploaded = false;
    let watermarkedUploaded = false;
    if (existing) {
      try {
        const [origHead, wmHead] = await Promise.all([
          headObject(originalKey, { transientRetries: 0 }),
          headObject(watermarkedKey, { transientRetries: 0 }),
        ]);
        originalUploaded = origHead.exists && origHead.size === input.fileSize;
        watermarkedUploaded = wmHead.exists && (wmHead.size ?? 0) > 0;

        if (originalUploaded) {
          const originalBuffer = await getObjectBuffer(originalKey);
          const actualHash = crypto.createHash('sha256').update(originalBuffer).digest('hex');
          if (actualHash.toLowerCase() === input.fileHash.toLowerCase()) {
            if (!watermarkedUploaded) {
              const wmBuffer = await generateServerWatermarkedJpeg({
                originalBuffer,
                activityName: assignment.activity.name,
                workerName: existing.user.name,
                capturedAt: new Date(input.capturedAt),
                deviceTimezone: input.deviceTimezone,
                latitude: input.latitude,
                longitude: input.longitude,
                gpsAccuracy: input.gpsAccuracy,
              });
              await putObjectBuffer(watermarkedKey, wmBuffer, 'image/jpeg');
              watermarkedUploaded = true;
            }
            const updated = await photosRepository.markUploaded(photo.id);
            await photosRepository.recordSyncSuccess(userId);
            await enqueueThumbnailJob(photo.id);
            return {
              status: 'already_uploaded' as const,
              photo: await attachPresignedUrls(updated),
            };
          }
          originalUploaded = false;
        }
      } catch (err) {
        console.warn('[initiateUpload] Retry auto-recovery skipped:', err);
        originalUploaded = false;
        watermarkedUploaded = false;
      }
    }

    const [originalUploadUrl, watermarkedUploadUrl] = await Promise.all([
      getPresignedPutUrl(originalKey, input.mimeType),
      getPresignedPutUrl(watermarkedKey, input.mimeType),
    ]);

    return {
      status: 'initiated' as const,
      photoId: photo.id,
      originalKey,
      watermarkedKey,
      originalUploadUrl,
      watermarkedUploadUrl,
      originalUploaded,
      watermarkedUploaded,
      expiresInSeconds: 900,
    };
  },

  async completeUpload(photoId: string, userId: string) {
    const photo = await photosRepository.findById(photoId);
    if (!photo) {
      throw new AppError(404, 'PHOTO_NOT_FOUND', 'Metadata foto tidak ditemukan');
    }

    if (photo.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN_PHOTO_ACCESS', 'Anda tidak berhak menyelesaikan upload foto ini');
    }

    if (photo.uploadStatus === 'uploaded') {
      return {
        status: 'already_uploaded' as const,
        photo: await attachPresignedUrls(photo),
      };
    }

    const [origHead, wmHead] = await Promise.all([
      headObjectWithConsistencyRetry(photo.originalKey),
      headObjectWithConsistencyRetry(photo.watermarkedKey),
    ]);

    if (!origHead.exists) {
      console.warn('[completeUpload] Missing original storage object', {
        photoId: photo.id,
        originalExists: origHead.exists,
        watermarkedExists: wmHead.exists,
        originalKey: photo.originalKey,
        watermarkedKey: photo.watermarkedKey,
      });
      throw new AppError(
        400,
        'OBJECTS_NOT_FOUND',
        'Berkas foto asli atau watermark belum diunggah ke object storage',
        {
          originalExists: origHead.exists,
          watermarkedExists: wmHead.exists,
        },
      );
    }

    const originalBuffer = await getObjectBuffer(photo.originalKey);
    const actualHash = crypto.createHash('sha256').update(originalBuffer).digest('hex');
    if (actualHash.toLowerCase() !== photo.fileHash.toLowerCase()) {
      throw new AppError(
        422,
        'FILE_HASH_MISMATCH',
        'Integritas berkas foto asli gagal (SHA-256 tidak cocok)',
      );
    }

    if (!wmHead.exists) {
      const wmBuffer = await generateServerWatermarkedJpeg({
        originalBuffer,
        activityName: photo.activity.name,
        workerName: photo.user.name,
        capturedAt: photo.capturedAt,
        deviceTimezone: photo.deviceTimezone,
        latitude: photo.latitude,
        longitude: photo.longitude,
        gpsAccuracy: photo.gpsAccuracy,
      });
      await putObjectBuffer(photo.watermarkedKey, wmBuffer, 'image/jpeg');
    }

    const updated = await photosRepository.markUploaded(photo.id);
    await photosRepository.recordSyncSuccess(userId);
    await enqueueThumbnailJob(photo.id);

    return {
      status: 'uploaded' as const,
      photo: await attachPresignedUrls(updated),
    };
  },

  async listForWorker(userId: string, activityId?: string) {
    const rows = await photosRepository.listWorkerPhotos(userId, activityId);
    return Promise.all(rows.map((p) => attachPresignedUrls(p)));
  },

  async getForWorker(photoId: string, userId: string) {
    const photo = await photosRepository.findById(photoId);
    if (!photo || photo.userId !== userId) {
      throw new AppError(404, 'PHOTO_NOT_FOUND', 'Dokumentasi tidak ditemukan');
    }
    return attachPresignedUrls(photo);
  },

  async getWorkerSyncStatus(userId: string) {
    const { grouped, latestBatches } = await photosRepository.getWorkerSyncSummary(userId);
    const counts = { initiated: 0, uploaded: 0, failed: 0 };
    for (const row of grouped) {
      counts[row.uploadStatus] = row._count._all;
    }
    return {
      counts,
      latestBatches,
    };
  },

  async listForAdmin(query: ListPhotosQuery, satkerCode: string) {
    const { items, total } = await photosRepository.listAdminPhotos({
      satkerCode,
      activityId: query.activityId,
      userId: query.userId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      uploadStatus: query.uploadStatus,
      verificationStatus: query.verificationStatus,
      search: query.search,
      page: query.page,
      limit: query.limit,
    });

    const itemsWithUrls = await Promise.all(items.map((p) => attachPresignedUrls(p)));
    return {
      items: itemsWithUrls,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getForAdmin(photoId: string, satkerCode: string) {
    const photo = await photosRepository.findAdminPhotoById(photoId, satkerCode);
    if (!photo) {
      throw new AppError(404, 'PHOTO_NOT_FOUND', 'Dokumentasi tidak ditemukan pada Satker ini');
    }
    return attachPresignedUrls(photo);
  },

  async listMapPoints(query: MapPointsQuery, satkerCode: string) {
    const rows = await photosRepository.listMapPoints({
      satkerCode,
      activityId: query.activityId,
      userId: query.userId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      verificationStatus: query.verificationStatus,
    });

    return Promise.all(
      rows.map(async (p) => ({
        id: p.id,
        latitude: p.latitude,
        longitude: p.longitude,
        gpsAccuracy: p.gpsAccuracy,
        capturedAt: p.capturedAt,
        verificationStatus: p.verificationStatus,
        workerName: p.user.name,
        mitraId: p.user.mitraId,
        activityId: p.activity.id,
        activityCode: p.activity.activityCode,
        activityName: p.activity.name,
        thumbnailUrl: await getPresignedGetUrl(p.thumbnailKey || p.watermarkedKey),
      })),
    );
  },
};
