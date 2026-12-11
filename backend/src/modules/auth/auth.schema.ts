import { z } from 'zod';

export const googleLoginSchema = z.object({
  idToken: z.string().min(10, 'Google ID token wajib diisi'),
  platform: z.enum(['web', 'android']).default('web'),
  deviceIdentifier: z.string().min(2).max(191),
  deviceName: z.string().min(2).max(191).default('Unknown Device'),
});

export const devLoginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  platform: z.enum(['web', 'android']).default('web'),
  deviceIdentifier: z.string().min(2).max(191).default('dev-browser'),
  deviceName: z.string().min(2).max(191).default('Development Client'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token wajib diisi'),
});

export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;
export type DevLoginInput = z.infer<typeof devLoginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
