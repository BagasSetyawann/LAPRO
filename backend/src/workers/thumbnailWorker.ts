import { Job, Queue, Worker } from 'bullmq';
import sharp from 'sharp';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { getRedisConnection } from '../config/redis';
import { getObjectBuffer, putObjectBuffer } from '../config/s3';

export interface ThumbnailJobData {
  photoId: string;
}

const QUEUE_NAME = 'lapro-thumbnail';

let thumbnailQueue: Queue<ThumbnailJobData> | null = null;
let thumbnailWorker: Worker<ThumbnailJobData> | null = null;

export async function processThumbnailJob(photoId: string): Promise<string | null> {
  const photo = await prisma.photo.findUnique({
    where: { id: photoId },
    include: { activity: { select: { satkerCode: true } } },
  });

  if (!photo || photo.uploadStatus !== 'uploaded') {
    return null;
  }

  if (photo.thumbnailKey) {
    return photo.thumbnailKey;
  }

  const sourceKey = photo.watermarkedKey || photo.originalKey;
  const sourceBuffer = await getObjectBuffer(sourceKey);

  const thumbBuffer = await sharp(sourceBuffer)
    .rotate()
    .resize({ width: 400, withoutEnlargement: true })
    .jpeg({ quality: 82 })
    .toBuffer();

  const satkerCode = photo.activity?.satkerCode || env.DEFAULT_SATKER_CODE;
  const thumbKey = `thumbnails/${satkerCode}/${photo.activityId}/${photo.id}.jpg`;

  await putObjectBuffer(thumbKey, thumbBuffer, 'image/jpeg');

  await prisma.photo.update({
    where: { id: photo.id },
    data: { thumbnailKey: thumbKey },
  });

  return thumbKey;
}

export function initThumbnailWorker(): void {
  if (env.QUEUE_DRIVER !== 'bullmq') return;
  const connection = getRedisConnection();
  if (!connection) return;

  if (!thumbnailQueue) {
    thumbnailQueue = new Queue<ThumbnailJobData>(QUEUE_NAME, {
      connection: connection as never,
    });
  }

  if (!thumbnailWorker) {
    thumbnailWorker = new Worker<ThumbnailJobData>(
      QUEUE_NAME,
      async (job: Job<ThumbnailJobData>) => {
        await processThumbnailJob(job.data.photoId);
      },
      { connection: connection as never, concurrency: 2 },
    );

    thumbnailWorker.on('failed', (job, err) => {
      console.error(`Thumbnail job failed (${job?.data.photoId}):`, err.message);
    });
  }
}

export async function enqueueThumbnailJob(photoId: string): Promise<void> {
  if (env.QUEUE_DRIVER === 'bullmq' && thumbnailQueue) {
    await thumbnailQueue.add(
      'generate-thumbnail',
      { photoId },
      { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: true },
    );
    return;
  }

  setImmediate(() => {
    void processThumbnailJob(photoId).catch((err) => {
      console.error(`Local thumbnail worker error for ${photoId}:`, err);
    });
  });
}

export async function closeThumbnailWorker(): Promise<void> {
  if (thumbnailWorker) {
    await thumbnailWorker.close();
    thumbnailWorker = null;
  }
  if (thumbnailQueue) {
    await thumbnailQueue.close();
    thumbnailQueue = null;
  }
}
