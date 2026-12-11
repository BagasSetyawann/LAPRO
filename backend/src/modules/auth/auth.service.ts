import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { User } from '@prisma/client';
import { env } from '../../config/env';
import { recordAuditLog } from '../../utils/audit';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { AppError } from '../../utils/response';
import { authRepository } from './auth.repository';
import { DevLoginInput, GoogleLoginInput, RefreshTokenInput } from './auth.schema';

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export interface GoogleTokenPayload {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleTokenPayload> {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Token Google tidak valid');
  }
  if (!payload.email_verified) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Email Google belum terverifikasi');
  }
  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    name: payload.name,
  };
}

function serializeUser(user: User) {
  return {
    id: user.id,
    googleEmail: user.googleEmail,
    name: user.name,
    role: user.role,
    mitraId: user.mitraId,
    satkerCode: user.satkerCode,
    satkerName: user.satkerCode === env.DEFAULT_SATKER_CODE ? env.DEFAULT_SATKER_NAME : `BPS Satker ${user.satkerCode}`,
    isActive: user.isActive,
  };
}

async function issueTokensForUser(
  user: User,
  device: { platform: string; deviceIdentifier: string; deviceName: string },
) {
  const placeholderHash = hashToken(crypto.randomUUID());
  const session = await authRepository.createSession({
    userId: user.id,
    refreshTokenHash: placeholderHash,
    deviceIdentifier: device.deviceIdentifier,
    deviceName: device.deviceName,
    platform: device.platform,
  });

  const refreshToken = signRefreshToken({
    sub: user.id,
    sessionId: session.id,
    jti: crypto.randomUUID(),
  });
  await authRepository.rotateSessionRefreshHash(session.id, hashToken(refreshToken));

  const accessToken = signAccessToken({
    sub: user.id,
    sessionId: session.id,
    role: user.role,
    satkerCode: user.satkerCode,
    email: user.googleEmail,
    name: user.name,
  });

  return {
    accessToken,
    refreshToken,
    user: serializeUser(user),
  };
}

export const authService = {
  verifyTokenFn: verifyGoogleIdToken,

  async loginWithGoogle(input: GoogleLoginInput) {
    let googleUser: GoogleTokenPayload;
    try {
      googleUser = await this.verifyTokenFn(input.idToken);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Verifikasi Google ID Token gagal');
    }

    let user = await authRepository.findActiveByGoogleSubOrEmail(
      googleUser.sub,
      googleUser.email,
    );

    if (!user) {
      throw new AppError(
        403,
        'ACCOUNT_NOT_AUTHORIZED',
        'Akun Google Anda belum terdaftar di sistem LAPRO. Hubungi Admin Kabupaten.',
      );
    }

    if (!user.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun Anda berstatus nonaktif.');
    }

    if (user.googleSub && user.googleSub !== googleUser.sub) {
      throw new AppError(403, 'GOOGLE_SUB_MISMATCH', 'Identitas Google Subject tidak cocok dengan akun terdaftar.');
    }

    if (!user.googleSub) {
      user = await authRepository.bindGoogleSub(user.id, googleUser.sub);
    }

    const authResult = await issueTokensForUser(user, input);

    await recordAuditLog({
      userId: user.id,
      action: 'AUTH_GOOGLE_LOGIN',
      entityType: 'user',
      entityId: user.id,
      metadata: { platform: input.platform, deviceIdentifier: input.deviceIdentifier },
    });

    return authResult;
  },

  async loginDev(input: DevLoginInput) {
    if (env.NODE_ENV === 'production') {
      throw new AppError(404, 'NOT_FOUND', 'Endpoint tidak tersedia pada mode produksi');
    }

    const user = await authRepository.findByEmail(input.email);
    if (!user) {
      throw new AppError(403, 'ACCOUNT_NOT_AUTHORIZED', 'Email belum terdaftar di database LAPRO');
    }
    if (!user.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun dinonaktifkan');
    }

    const authResult = await issueTokensForUser(user, input);
    await recordAuditLog({
      userId: user.id,
      action: 'AUTH_DEV_LOGIN',
      entityType: 'user',
      entityId: user.id,
      metadata: { platform: input.platform, deviceIdentifier: input.deviceIdentifier },
    });

    return authResult;
  },

  async refresh(input: RefreshTokenInput) {
    let payload;
    try {
      payload = verifyRefreshToken(input.refreshToken);
    } catch {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token tidak valid atau kedaluwarsa');
    }

    const tokenHash = hashToken(input.refreshToken);
    const session = await authRepository.findValidSessionByHash(tokenHash);
    if (!session || session.id !== payload.sessionId) {
      throw new AppError(401, 'SESSION_REVOKED', 'Sesi tidak ditemukan atau sudah dicabut');
    }

    if (!session.user || session.user.deletedAt !== null || !session.user.isActive) {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Akun tidak aktif');
    }

    const newRefreshToken = signRefreshToken({
      sub: session.user.id,
      sessionId: session.id,
      jti: crypto.randomUUID(),
    });
    await authRepository.rotateSessionRefreshHash(session.id, hashToken(newRefreshToken));

    const accessToken = signAccessToken({
      sub: session.user.id,
      sessionId: session.id,
      role: session.user.role,
      satkerCode: session.user.satkerCode,
      email: session.user.googleEmail,
      name: session.user.name,
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: serializeUser(session.user),
    };
  },

  async logout(sessionId: string, userId: string) {
    await authRepository.revokeSession(sessionId);
    await recordAuditLog({
      userId,
      action: 'AUTH_LOGOUT',
      entityType: 'device_session',
      entityId: sessionId,
    });
    return { loggedOut: true };
  },

  async getMe(userId: string) {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
    }
    return serializeUser(user);
  },

  async getDevConfig() {
    if (env.NODE_ENV === 'production') {
      return { devLoginEnabled: false, googleClientId: env.GOOGLE_CLIENT_ID, accounts: [] };
    }
    const accounts = await authRepository.listDevUsers();
    return {
      devLoginEnabled: true,
      googleClientId: env.GOOGLE_CLIENT_ID,
      accounts,
    };
  },
};
