import { z } from 'zod';

export const createUserSchema = z.object({
  googleEmail: z.string().email('Email Google tidak valid'),
  name: z.string().min(2).max(255),
  role: z.enum(['field_worker', 'admin_kabupaten']).default('field_worker'),
  mitraId: z.string().max(64).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  mitraId: z.string().max(64).optional().nullable(),
  role: z.enum(['field_worker', 'admin_kabupaten']).optional(),
  isActive: z.boolean().optional(),
});

export const listUsersQuerySchema = z.object({
  role: z.enum(['field_worker', 'admin_kabupaten']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
