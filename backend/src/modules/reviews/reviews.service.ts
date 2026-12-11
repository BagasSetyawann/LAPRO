import { VerificationStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/response';
import { ReviewPhotoInput } from './reviews.schema';

export const reviewsService = {
  async reviewPhoto(
    photoId: string,
    input: ReviewPhotoInput,
    reviewerId: string,
    satkerCode: string,
  ) {
    const photo = await prisma.photo.findFirst({
      where: {
        id: photoId,
        activity: { satkerCode, deletedAt: null },
      },
      include: { activity: { select: { id: true, satkerCode: true } } },
    });

    if (!photo) {
      throw new AppError(404, 'PHOTO_NOT_FOUND', 'Dokumentasi tidak ditemukan pada Satker ini');
    }

    if (photo.uploadStatus !== 'uploaded') {
      throw new AppError(400, 'PHOTO_NOT_UPLOADED', 'Foto belum selesai diunggah sehingga belum bisa diperiksa');
    }

    const cleanNotes = input.notes?.trim() || null;

    const result = await prisma.$transaction(async (tx) => {
      const review = await tx.photoReview.create({
        data: {
          photoId: photo.id,
          reviewerId,
          status: input.status as VerificationStatus,
          notes: cleanNotes,
        },
        include: {
          reviewer: { select: { id: true, name: true, googleEmail: true } },
        },
      });

      const updatedPhoto = await tx.photo.update({
        where: { id: photo.id },
        data: { verificationStatus: input.status as VerificationStatus },
      });

      return { review, updatedPhoto };
    });

    await recordAuditLog({
      userId: reviewerId,
      action: input.status === 'accepted' ? 'PHOTO_ACCEPTED' : 'PHOTO_REJECTED',
      entityType: 'photo',
      entityId: photo.id,
      metadata: {
        status: input.status,
        notes: cleanNotes,
        activityId: photo.activityId,
      },
    });

    return result;
  },
};
