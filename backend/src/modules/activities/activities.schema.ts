import { z } from 'zod';

const activityBaseSchema = z.object({
  activityCode: z.string().min(2).max(64),
  name: z.string().min(3).max(255),
  description: z.string().max(2000).optional().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format startDate harus YYYY-MM-DD'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format endDate harus YYYY-MM-DD'),
  status: z.enum(['draft', 'active', 'closed', 'cancelled']).default('active'),
});

export const createActivitySchema = activityBaseSchema.refine(
  (data) => new Date(data.endDate) >= new Date(data.startDate),
  {
    message: 'Tanggal selesai (endDate) tidak boleh lebih awal dari tanggal mulai (startDate)',
    path: ['endDate'],
  },
);

export const updateActivitySchema = activityBaseSchema.partial().refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.endDate) >= new Date(data.startDate);
    }
    return true;
  },
  {
    message: 'Tanggal selesai (endDate) tidak boleh lebih awal dari tanggal mulai (startDate)',
    path: ['endDate'],
  },
);

export const assignWorkersSchema = z.object({
  userIds: z.array(z.string().uuid()).default([]),
  revokeUserIds: z.array(z.string().uuid()).default([]),
});

export const listActivitiesQuerySchema = z.object({
  status: z.enum(['draft', 'active', 'closed', 'cancelled']).optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
export type AssignWorkersInput = z.infer<typeof assignWorkersSchema>;
