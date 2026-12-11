import { UserRole } from '@prisma/client';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/response';
import { usersRepository } from './users.repository';
import { CreateUserInput, UpdateUserInput } from './users.schema';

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
        id: u.id,
        googleEmail: u.googleEmail,
        googleSubBound: Boolean(u.googleSub),
        name: u.name,
        role: u.role,
        mitraId: u.mitraId,
        satkerCode: u.satkerCode,
        isActive: u.isActive,
        createdAt: u.createdAt,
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

    const created = await usersRepository.create({
      googleEmail: normalizedEmail,
      name: input.name.trim(),
      role: input.role,
      mitraId: input.mitraId?.trim() || null,
      satkerCode,
      isActive: input.isActive,
    });

    await recordAuditLog({
      userId: adminId,
      action: 'USER_REGISTERED',
      entityType: 'user',
      entityId: created.id,
      metadata: { googleEmail: created.googleEmail, role: created.role, satkerCode },
    });

    return created;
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

    const updated = await usersRepository.update(target.id, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.mitraId !== undefined ? { mitraId: input.mitraId?.trim() || null } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    });

    if (input.isActive === false) {
      await usersRepository.revokeAllSessions(target.id);
    }

    await recordAuditLog({
      userId: adminId,
      action: input.isActive === false ? 'USER_DEACTIVATED' : 'USER_UPDATED',
      entityType: 'user',
      entityId: updated.id,
      metadata: { changes: input },
    });

    return updated;
  },
};
