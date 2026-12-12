import { z } from 'zod';

const usernameSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9._-]{3,64}$/, 'Username hanya boleh huruf, angka, titik, garis bawah, atau hubung (3-64 karakter)');

const passwordSchema = z.string().min(6, 'Password minimal 6 karakter').max(128);

export const createUserSchema = z.object({
  googleEmail: z.string().email('Email Google tidak valid'),
  name: z.string().min(2).max(255),
  role: z.enum(['field_worker', 'admin_kabupaten']).default('field_worker'),
  mitraId: z.string().max(64).optional().nullable(),
  honorSheetName: z.string().max(255).optional().nullable(),
  username: usernameSchema.optional().nullable(),
  password: passwordSchema.optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  mitraId: z.string().max(64).optional().nullable(),
  honorSheetName: z.string().max(255).optional().nullable(),
  username: usernameSchema.optional().nullable(),
  password: passwordSchema.optional().nullable(),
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
