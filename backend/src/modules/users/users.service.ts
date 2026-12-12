import { User, UserRole } from '@prisma/client';
import { recordAuditLog } from '../../utils/audit';
import { hashPassword } from '../../utils/password';
import { AppError } from '../../utils/response';
import { usersRepository } from './users.repository';
import { CreateUserInput, UpdateUserInput } from './users.schema';

function sanitizeUser(u: User) {
  return {
    id: u.id,
    googleEmail: u.googleEmail,
    username: u.username,
    hasPassword: Boolean(u.passwordHash),
    googleSubBound: Boolean(u.googleSub),
    name: u.name,
    role: u.role,
    mitraId: u.mitraId,
    honorSheetName: u.honorSheetName,
    satkerCode: u.satkerCode,
    isActive: u.isActive,
    createdAt: u.createdAt,
  };
}

export const usersService = {
  async list(params: {
    satkerCode: string;
    role?: UserRole;
    isActive?: boolean;
    search?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await usersRepository.list(params);
    return {
      items: items.map((u) => ({
        ...sanitizeUser(u),
        activeAssignmentsCount: u._count.assignments,
        uploadedPhotosCount: u._count.photos,
      })),
      meta: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  },

  async create(input: CreateUserInput, adminId: string, satkerCode: string) {
    const normalizedEmail = input.googleEmail.trim().toLowerCase();
    const existing = await usersRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'Email Google sudah terdaftar di sistem');
    }

    const normalizedUsername = input.username?.trim().toLowerCase() || null;
    if (normalizedUsername) {
      const taken = await usersRepository.findByUsername(normalizedUsername);
      if (taken) {
        throw new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Username sudah digunakan akun lain');
      }
    }

    const passwordHash =
      input.password && input.password.length >= 6 ? await hashPassword(input.password) : null;

    const created = await usersRepository.create({
      googleEmail: normalizedEmail,
      username: normalizedUsername,
      passwordHash,
      name: input.name.trim(),
      role: input.role,
      mitraId: input.mitraId?.trim() || null,
      honorSheetName: input.honorSheetName?.trim() || null,
      satkerCode,
      isActive: input.isActive,
    });

    await recordAuditLog({
      userId: adminId,
      action: 'USER_REGISTERED',
      entityType: 'user',
      entityId: created.id,
      metadata: {
        googleEmail: created.googleEmail,
        username: created.username,
        hasPassword: Boolean(passwordHash),
        role: created.role,
        satkerCode,
      },
    });

    return sanitizeUser(created);
  },

  async update(
    targetUserId: string,
    input: UpdateUserInput,
    adminId: string,
    satkerCode: string,
  ) {
    const target = await usersRepository.findByIdInSatker(targetUserId, satkerCode);
    if (!target) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan pada Satker ini');
    }

    if (target.id === adminId && input.isActive === false) {
      throw new AppError(400, 'CANNOT_DEACTIVATE_SELF', 'Admin tidak dapat menonaktifkan akunnya sendiri');
    }

    let nextUsername: string | null | undefined = undefined;
    if (input.username !== undefined) {
      nextUsername = input.username?.trim().toLowerCase() || null;
      if (nextUsername) {
        const taken = await usersRepository.findByUsername(nextUsername);
        if (taken && taken.id !== target.id) {
          throw new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Username sudah digunakan akun lain');
        }
      }
    }

    const nextPasswordHash =
      input.password && input.password.length >= 6 ? await hashPassword(input.password) : undefined;

    const updated = await usersRepository.update(target.id, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.mitraId !== undefined ? { mitraId: input.mitraId?.trim() || null } : {}),
      ...(input.honorSheetName !== undefined
        ? { honorSheetName: input.honorSheetName?.trim() || null }
        : {}),
      ...(nextUsername !== undefined ? { username: nextUsername } : {}),
      ...(nextPasswordHash !== undefined ? { passwordHash: nextPasswordHash } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    if (input.isActive === false) {
      await usersRepository.revokeAllSessions(target.id);
    }

    await recordAuditLog({
      userId: adminId,
      action:
        input.isActive === false
          ? 'USER_DEACTIVATED'
          : nextPasswordHash
            ? 'USER_PASSWORD_SET'
            : 'USER_UPDATED',
      entityType: 'user',
      entityId: updated.id,
      metadata: {
        name: input.name,
        username: nextUsername,
        mitraId: input.mitraId,
        honorSheetName: input.honorSheetName,
        isActive: input.isActive,
        passwordUpdated: Boolean(nextPasswordHash),
      },
    });

    return sanitizeUser(updated);
  },
};
