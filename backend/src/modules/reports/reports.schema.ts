import { z } from 'zod';

export const reportsQuerySchema = z.object({
  format: z.enum(['json', 'pdf', 'excel', 'zip']).default('json'),
  activityId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  verificationStatus: z.enum(['pending', 'accepted', 'rejected']).optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  month: z.string().trim().min(4).max(32).optional(),
  photoType: z.enum(['watermarked', 'original', 'both']).default('watermarked'),
});

export type ReportsQuery = z.infer<typeof reportsQuerySchema>;
