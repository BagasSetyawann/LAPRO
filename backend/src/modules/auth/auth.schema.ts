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

export const passwordLoginSchema = z.object({
  username: z.string().trim().min(2, 'Username wajib diisi').max(255),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  platform: z.enum(['web', 'android']).default('android'),
  deviceIdentifier: z.string().min(2).max(191).default('android-app'),
  deviceName: z.string().min(2).max(191).default('Android LAPRO'),
});

export const mobileGoogleCompleteSchema = z.object({
  attemptId: z.string().min(24).max(128),
  idToken: z.string().min(10, 'Google ID token wajib diisi'),
  deviceName: z.string().min(2).max(191).default('Android Google Sign-In'),
});

export const mobileGooglePollQuerySchema = z.object({
  attemptId: z.string().min(24).max(128),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token wajib diisi'),
});

export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;
export type DevLoginInput = z.infer<typeof devLoginSchema>;
export type PasswordLoginInput = z.infer<typeof passwordLoginSchema>;
export type MobileGoogleCompleteInput = z.infer<typeof mobileGoogleCompleteSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
