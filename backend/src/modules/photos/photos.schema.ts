import { z } from 'zod';

export const initiatePhotoSchema = z.object({
  id: z.string().uuid('Photo ID harus UUID v4 yang dibuat di perangkat'),
  activityId: z.string().uuid('activityId tidak valid'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  gpsAccuracy: z.number().min(0),
  capturedAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  deviceTimezone: z.string().min(1).max(64),
  deviceIdentifier: z.string().min(1).max(191),
  fileHash: z.string().regex(/^[a-fA-F0-9]{64}$/, 'fileHash harus SHA-256 hex 64 karakter'),
  fileSize: z.number().int().positive().max(25 * 1024 * 1024),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  metadata: z.record(z.unknown()).default({}),
});

export const completePhotoSchema = z.object({
  syncBatchId: z.string().uuid().optional(),
});

export const listPhotosQuerySchema = z.object({
  activityId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  uploadStatus: z.enum(['initiated', 'uploaded', 'failed']).optional(),
  verificationStatus: z.enum(['pending', 'accepted', 'rejected']).optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const mapPointsQuerySchema = z.object({
  activityId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  verificationStatus: z.enum(['pending', 'accepted', 'rejected']).optional(),
});

export type InitiatePhotoInput = z.infer<typeof initiatePhotoSchema>;
export type ListPhotosQuery = z.infer<typeof listPhotosQuerySchema>;
export type MapPointsQuery = z.infer<typeof mapPointsQuerySchema>;
