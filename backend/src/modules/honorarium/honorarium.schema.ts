import { z } from 'zod';

export const honorariumQuerySchema = z.object({
  month: z.string().trim().min(4).max(32).optional(),
  refresh: z.enum(['true', 'false']).optional(),
});

export const updateHonorariumConfigSchema = z.object({
  publishedSheetBaseUrl: z
    .string()
    .trim()
    .url('URL Google Spreadsheet tidak valid')
    .refine(
      (u) => u.startsWith('https://docs.google.com/spreadsheets/'),
      'URL harus berasal dari Google Spreadsheets (https://docs.google.com/spreadsheets/...)',
    ),
  monthlyLimit: z.coerce
    .number()
    .int()
    .min(0, 'Batas honor tidak boleh negatif')
    .max(100000000, 'Batas honor maksimal Rp 100.000.000'),
  activeYear: z.coerce.number().int().min(2020).max(2100),
  monthGids: z.record(z.string(), z.string()).optional(),
});

export const syncHonorariumUsersSchema = z.object({
  month: z.string().trim().min(4).max(32).optional(),
});

export type HonorariumQueryInput = z.infer<typeof honorariumQuerySchema>;
export type UpdateHonorariumConfigInput = z.infer<typeof updateHonorariumConfigSchema>;
export type SyncHonorariumUsersInput = z.infer<typeof syncHonorariumUsersSchema>;
