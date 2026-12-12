import { ActivityStatus } from '@prisma/client';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/response';
import {
  formatMonthKey,
  getCurrentWitaYearMonth,
  getMonthDateRange,
} from '../honorarium/honorarium.parser';
import { honorariumService } from '../honorarium/honorarium.service';
import { activitiesRepository } from './activities.repository';
import {
  AssignWorkersInput,
  CreateActivityInput,
  UpdateActivityInput,
} from './activities.schema';

export const activitiesService = {
  async listForWorker(userId: string, satkerCode: string, now = new Date()) {
    try {
      await honorariumService.ensureWorkerSheetAssignments(userId, satkerCode, now);
    } catch {
      // Non-fatal: tetapkan daftar kegiatan lokal dari database jika sheet sementara tidak terjangkau
    }
    const currentWita = getCurrentWitaYearMonth(now);
    const { startDate, endDate } = getMonthDateRange(
      currentWita.year,
      currentWita.month,
    );
    const items = await activitiesRepository.listWorkerActivitiesInRange(
      userId,
      satkerCode,
      startDate,
      endDate,
    );
    return items.map((a) => ({
      id: a.id,
      activityCode: a.activityCode,
      name: a.name,
      description: a.description,
      startDate: a.startDate.toISOString().slice(0, 10),
      endDate: a.endDate.toISOString().slice(0, 10),
      satkerCode: a.satkerCode,
      status: a.status,
      assignedAt: a.assignments[0]?.assignedAt ?? null,
      myPhotoCount: a._count.photos,
    }));
  },

  async getWorkerCompliance(userId: string, satkerCode: string, now = new Date()) {
    const currentWita = getCurrentWitaYearMonth(now);
    const currentMonth = formatMonthKey(currentWita.year, currentWita.month);
    const [currentActivities, prevCompliance] = await Promise.all([
      this.listForWorker(userId, satkerCode, now),
      honorariumService.getMissingPreviousMonthActivities(userId, satkerCode, now),
    ]);

    const missingCurrentActivities = currentActivities.filter(
      (a) => a.status === 'active' && a.myPhotoCount === 0,
    );

    return {
      currentMonth,
      previousMonth: prevCompliance.previousMonth,
      missingCurrentMonthCount: missingCurrentActivities.length,
      missingCurrentActivities,
      missingPreviousCount: prevCompliance.missingActivities.length,
      missingPreviousActivities: prevCompliance.missingActivities,
      honorariumLocked: prevCompliance.missingActivities.length > 0,
    };
  },

  async getForWorker(activityId: string, userId: string, satkerCode: string) {
    const activity = await activitiesRepository.findWorkerActivityById(
      activityId,
      userId,
      satkerCode,
    );
    if (!activity) {
      throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Kegiatan tidak ditemukan atau Anda tidak ditugaskan');
    }
    return {
      id: activity.id,
      activityCode: activity.activityCode,
      name: activity.name,
      description: activity.description,
      startDate: activity.startDate.toISOString().slice(0, 10),
      endDate: activity.endDate.toISOString().slice(0, 10),
      satkerCode: activity.satkerCode,
      status: activity.status,
      assignedAt: activity.assignments[0]?.assignedAt ?? null,
      myPhotoCount: activity._count.photos,
    };
  },

  async listForAdmin(params: {
    satkerCode: string;
    status?: ActivityStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await activitiesRepository.listAdminActivities(params);
    return {
      items: items.map((a) => ({
        id: a.id,
        activityCode: a.activityCode,
        name: a.name,
        description: a.description,
        startDate: a.startDate.toISOString().slice(0, 10),
        endDate: a.endDate.toISOString().slice(0, 10),
        satkerCode: a.satkerCode,
        status: a.status,
        createdAt: a.createdAt,
        photoCount: a._count.photos,
        workerCount: a._count.assignments,
        assignedWorkers: a.assignments.map((asg) => asg.user),
      })),
      meta: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  },

  async getForAdmin(activityId: string, satkerCode: string) {
    const activity = await activitiesRepository.findAdminActivityById(activityId, satkerCode);
    if (!activity) {
      throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Kegiatan tidak ditemukan pada Satker ini');
    }
    return {
      ...activity,
      startDate: activity.startDate.toISOString().slice(0, 10),
      endDate: activity.endDate.toISOString().slice(0, 10),
      assignedWorkers: activity.assignments.map((asg) => asg.user),
    };
  },

  async create(input: CreateActivityInput, adminId: string, satkerCode: string) {
    const existing = await activitiesRepository.findByCode(input.activityCode);
    if (existing) {
      throw new AppError(409, 'ACTIVITY_CODE_EXISTS', 'Kode kegiatan sudah digunakan');
    }

    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    if (endDate < startDate) {
      throw new AppError(400, 'INVALID_DATE_RANGE', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
    }

    const created = await activitiesRepository.create({
      activityCode: input.activityCode,
      name: input.name,
      description: input.description ?? null,
      startDate,
      endDate,
      satkerCode,
      status: input.status,
      createdBy: adminId,
    });

    await recordAuditLog({
      userId: adminId,
      action: 'ACTIVITY_CREATED',
      entityType: 'activity',
      entityId: created.id,
      metadata: { activityCode: created.activityCode, satkerCode },
    });

    return {
      ...created,
      startDate: created.startDate.toISOString().slice(0, 10),
      endDate: created.endDate.toISOString().slice(0, 10),
    };
  },

  async update(
    activityId: string,
    input: UpdateActivityInput,
    adminId: string,
    satkerCode: string,
  ) {
    const existing = await activitiesRepository.findAdminActivityById(activityId, satkerCode);
    if (!existing) {
      throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Kegiatan tidak ditemukan pada Satker ini');
    }

    const nextStart = input.startDate ? new Date(input.startDate) : existing.startDate;
    const nextEnd = input.endDate ? new Date(input.endDate) : existing.endDate;
    if (nextEnd < nextStart) {
      throw new AppError(400, 'INVALID_DATE_RANGE', 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
    }

    const updated = await activitiesRepository.update(activityId, {
      ...(input.activityCode ? { activityCode: input.activityCode } : {}),
      ...(input.name ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.startDate ? { startDate: nextStart } : {}),
      ...(input.endDate ? { endDate: nextEnd } : {}),
      ...(input.status ? { status: input.status } : {}),
    });

    await recordAuditLog({
      userId: adminId,
      action: 'ACTIVITY_UPDATED',
      entityType: 'activity',
      entityId: updated.id,
      metadata: { changes: input },
    });

    return {
      ...updated,
      startDate: updated.startDate.toISOString().slice(0, 10),
      endDate: updated.endDate.toISOString().slice(0, 10),
    };
  },

  async close(activityId: string, adminId: string, satkerCode: string) {
    const existing = await activitiesRepository.findAdminActivityById(activityId, satkerCode);
    if (!existing) {
      throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Kegiatan tidak ditemukan pada Satker ini');
    }

    const closed = await activitiesRepository.closeActivity(activityId);
    await recordAuditLog({
      userId: adminId,
      action: 'ACTIVITY_CLOSED',
      entityType: 'activity',
      entityId: closed.id,
    });
    return closed;
  },

  async manageAssignments(
    activityId: string,
    input: AssignWorkersInput,
    adminId: string,
    satkerCode: string,
  ) {
    const activity = await activitiesRepository.findAdminActivityById(activityId, satkerCode);
    if (!activity) {
      throw new AppError(404, 'ACTIVITY_NOT_FOUND', 'Kegiatan tidak ditemukan pada Satker ini');
    }

    const activeUserIds = await activitiesRepository.getActiveAssignmentUserIds(activityId);

    const toAssign: string[] = [];
    if (input.userIds.length > 0) {
      const validWorkers = await activitiesRepository.findValidWorkersInSatker(
        input.userIds,
        satkerCode,
      );
      if (validWorkers.length !== new Set(input.userIds).size) {
        throw new AppError(
          403,
          'INVALID_ASSIGNEE_SATKER',
          'Sebagian petugas tidak ditemukan atau berada di luar Satker Anda',
        );
      }

      for (const id of new Set(input.userIds)) {
        if (!activeUserIds.has(id)) {
          toAssign.push(id);
        }
      }
      await activitiesRepository.createAssignments(activityId, toAssign, adminId);
    }

    const toRevoke = input.revokeUserIds.filter((id) => activeUserIds.has(id));
    if (toRevoke.length > 0) {
      await activitiesRepository.revokeAssignments(activityId, toRevoke);
    }

    if (toAssign.length > 0 || toRevoke.length > 0) {
      await recordAuditLog({
        userId: adminId,
        action: 'ASSIGNMENTS_UPDATED',
        entityType: 'activity',
        entityId: activityId,
        metadata: { assignedUserIds: toAssign, revokedUserIds: toRevoke },
      });
    }

    return activitiesService.getForAdmin(activityId, satkerCode);
  },
};
