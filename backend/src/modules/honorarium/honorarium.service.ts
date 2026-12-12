import { Prisma, User } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/response';
import { activitiesRepository } from '../activities/activities.repository';
import {
  buildSheetActivityCode,
  DEFAULT_ACTIVE_YEAR,
  DEFAULT_MONTH_GIDS,
  DEFAULT_MONTHLY_LIMIT,
  DEFAULT_PUBLISHED_SHEET_BASE,
  formatMonthKey,
  getAllowedMonthsForWorker,
  getCurrentWitaYearMonth,
  getMonthDateRange,
  getPreviousYearMonth,
  getYearMonths,
  isFutureMonth,
  normalizePersonName,
  normalizePublishedSheetBaseUrl,
  ParsedHonorariumRow,
  parseCsv,
  parseHonorariumSheet,
  parseMonthKey,
  parsePublishedTabs,
} from './honorarium.parser';
import { UpdateHonorariumConfigInput } from './honorarium.schema';

export interface ResolvedHonorariumConfig {
  satkerCode: string;
  publishedSheetBaseUrl: string;
  monthlyLimit: number;
  activeYear: number;
  monthGids: Record<string, string>;
}

export type HonorariumTestFetcher = (
  monthKey: string,
  config: ResolvedHonorariumConfig,
) => Promise<string | string[][]>;

const CACHE_TTL_MS = 2 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10000;

const sheetCache = new Map<string, { fetchedAt: number; rows: ParsedHonorariumRow[] }>();
let testFetcher: HonorariumTestFetcher | null = null;

export function setHonorariumFetcherForTest(fetcher: HonorariumTestFetcher | null): void {
  testFetcher = fetcher;
  sheetCache.clear();
}

export function isHonorariumTestFetcherActive(): boolean {
  return testFetcher !== null;
}

export function clearHonorariumCache(): void {
  sheetCache.clear();
}

async function resolveActorAdminId(
  satkerCode: string,
  preferredAdminId?: string,
): Promise<string | null> {
  if (preferredAdminId) return preferredAdminId;
  const admin = await prisma.user.findFirst({
    where: { satkerCode, role: 'admin_kabupaten', deletedAt: null, isActive: true },
    select: { id: true },
  });
  if (admin) return admin.id;
  const fallback = await prisma.user.findFirst({
    where: { satkerCode, deletedAt: null },
    select: { id: true },
  });
  return fallback?.id ?? null;
}

async function ensureActivitiesAndAssignmentsForRows(params: {
  satkerCode: string;
  selectedMonth: string;
  year: number;
  monthNumber: number;
  rows: Array<{ row: ParsedHonorariumRow; userId: string }>;
  actorAdminId: string;
}): Promise<{
  activitiesCreated: number;
  activitiesExisting: number;
  assignmentsCreated: number;
  assignmentsExisting: number;
}> {
  const distinctNames = new Map<string, string>();
  for (const item of params.rows) {
    for (const act of item.row.activities) {
      const key = act.name.trim().toUpperCase();
      if (key && !distinctNames.has(key)) {
        distinctNames.set(key, act.name.trim());
      }
    }
  }

  if (distinctNames.size === 0) {
    return {
      activitiesCreated: 0,
      activitiesExisting: 0,
      assignmentsCreated: 0,
      assignmentsExisting: 0,
    };
  }

  const codeByUpperName = new Map<string, string>();
  const codes: string[] = [];
  for (const [upper, rawName] of distinctNames.entries()) {
    const code = buildSheetActivityCode(
      params.satkerCode,
      params.year,
      params.monthNumber,
      rawName,
    );
    codeByUpperName.set(upper, code);
    codes.push(code);
  }

  const existingActivities = await prisma.activity.findMany({
    where: { activityCode: { in: codes } },
    select: { id: true, activityCode: true },
  });
  const activityIdByCode = new Map<string, string>();
  for (const act of existingActivities) {
    activityIdByCode.set(act.activityCode, act.id);
  }

  const { startDate, endDate } = getMonthDateRange(params.year, params.monthNumber);
  let activitiesCreated = 0;
  let activitiesExisting = 0;

  for (const [upper, rawName] of distinctNames.entries()) {
    const code = codeByUpperName.get(upper)!;
    if (activityIdByCode.has(code)) {
      activitiesExisting++;
      continue;
    }

    const created = await prisma.activity.create({
      data: {
        activityCode: code,
        name: `${rawName} (${params.selectedMonth})`,
        description: `Sinkronisasi otomatis dari Google Spreadsheet (${params.selectedMonth})`,
        startDate,
        endDate,
        satkerCode: params.satkerCode,
        status: 'active',
        createdBy: params.actorAdminId,
      },
      select: { id: true, activityCode: true },
    });
    activityIdByCode.set(created.activityCode, created.id);
    activitiesCreated++;
  }

  const allActivityIds = Array.from(activityIdByCode.values());
  const allUserIds = Array.from(new Set(params.rows.map((r) => r.userId)));

  const existingAssignments = await prisma.activityAssignment.findMany({
    where: {
      activityId: { in: allActivityIds },
      userId: { in: allUserIds },
      revokedAt: null,
    },
    select: { activityId: true, userId: true },
  });
  const existingPairSet = new Set(
    existingAssignments.map((a) => `${a.activityId}:${a.userId}`),
  );

  const toCreate: Array<{ activityId: string; userId: string; assignedBy: string }> = [];
  const seenNewPairs = new Set<string>();
  let assignmentsExisting = 0;

  for (const item of params.rows) {
    for (const act of item.row.activities) {
      const code = codeByUpperName.get(act.name.trim().toUpperCase());
      const activityId = code ? activityIdByCode.get(code) : undefined;
      if (!activityId) continue;

      const pairKey = `${activityId}:${item.userId}`;
      if (existingPairSet.has(pairKey)) {
        assignmentsExisting++;
        continue;
      }
      if (!seenNewPairs.has(pairKey)) {
        seenNewPairs.add(pairKey);
        toCreate.push({
          activityId,
          userId: item.userId,
          assignedBy: params.actorAdminId,
        });
      }
    }
  }

  if (toCreate.length > 0) {
    await prisma.activityAssignment.createMany({ data: toCreate });
  }

  return {
    activitiesCreated,
    activitiesExisting,
    assignmentsCreated: toCreate.length,
    assignmentsExisting,
  };
}

function toStringRecord(val: unknown): Record<string, string> {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    return { ...DEFAULT_MONTH_GIDS };
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim()) {
      out[k.trim().toUpperCase()] = v.trim();
    }
  }
  return Object.keys(out).length > 0 ? out : { ...DEFAULT_MONTH_GIDS };
}

function findMatchedUser<
  T extends {
    id: string;
    name: string;
    googleEmail: string;
    mitraId: string | null;
    honorSheetName: string | null;
  },
>(row: ParsedHonorariumRow, users: T[]): T | null {
  if (row.email) {
    const byEmail = users.find((u) => u.googleEmail.toLowerCase() === row.email);
    if (byEmail) return byEmail;
  }

  const rowNorm = normalizePersonName(row.nama);
  if (!rowNorm) return null;

  const byOverride = users.find(
    (u) => u.honorSheetName && normalizePersonName(u.honorSheetName) === rowNorm,
  );
  if (byOverride) return byOverride;

  const byName = users.find((u) => normalizePersonName(u.name) === rowNorm);
  return byName ?? null;
}

async function resolveSheetCsvUrl(
  config: ResolvedHonorariumConfig,
  monthKey: string,
): Promise<string> {
  const normalizedMonth = monthKey.trim().toUpperCase();
  const baseUrl = normalizePublishedSheetBaseUrl(config.publishedSheetBaseUrl);

  try {
    const pubResponse = await fetch(`${baseUrl}/pubhtml`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (pubResponse.ok) {
      const html = await pubResponse.text();
      const publishedTabs = parsePublishedTabs(html);
      if (publishedTabs.size > 0) {
        const liveGid = publishedTabs.get(normalizedMonth);
        if (!liveGid) {
          throw new Error(
            `Data bulan ${normalizedMonth} belum tersedia atau belum dipublikasikan di Google Sheets.`,
          );
        }
        return `${baseUrl}/pub?gid=${liveGid}&single=true&output=csv`;
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('belum tersedia')) {
      throw err;
    }
  }

  const fallbackGid =
    config.monthGids[normalizedMonth] ?? DEFAULT_MONTH_GIDS[normalizedMonth];
  if (!fallbackGid) {
    throw new Error(
      `Data bulan ${normalizedMonth} belum memiliki konfigurasi tab Google Sheets.`,
    );
  }
  return `${baseUrl}/pub?gid=${fallbackGid}&single=true&output=csv`;
}

async function fetchAndParseMonthRows(
  config: ResolvedHonorariumConfig,
  monthKey: string,
  refresh: boolean,
): Promise<ParsedHonorariumRow[]> {
  const normalizedMonth = monthKey.trim().toUpperCase();
  const cacheKey = `${config.satkerCode}:${config.publishedSheetBaseUrl}:${config.monthlyLimit}:${normalizedMonth}`;

  if (!refresh && !testFetcher) {
    const cached = sheetCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return cached.rows;
    }
  }

  let table: string[][];
  if (testFetcher) {
    const raw = await testFetcher(normalizedMonth, config);
    table = typeof raw === 'string' ? parseCsv(raw) : raw;
  } else {
    const url = await resolveSheetCsvUrl(config, normalizedMonth);
    const response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(
        `Gagal mengambil data dari Google Sheets (HTTP ${response.status}). Pastikan link Publish to Web sudah benar.`,
      );
    }
    const csvText = await response.text();
    table = parseCsv(csvText);
  }

  const parsed = parseHonorariumSheet(table, config.monthlyLimit);
  if (!testFetcher) {
    sheetCache.set(cacheKey, { fetchedAt: Date.now(), rows: parsed });
  }
  return parsed;
}

export const honorariumService = {
  async getConfig(satkerCode: string): Promise<ResolvedHonorariumConfig> {
    const row = await prisma.honorariumConfig.findUnique({ where: { satkerCode } });
    if (!row) {
      return {
        satkerCode,
        publishedSheetBaseUrl: DEFAULT_PUBLISHED_SHEET_BASE,
        monthlyLimit: DEFAULT_MONTHLY_LIMIT,
        activeYear: DEFAULT_ACTIVE_YEAR,
        monthGids: { ...DEFAULT_MONTH_GIDS },
      };
    }

    return {
      satkerCode: row.satkerCode,
      publishedSheetBaseUrl: normalizePublishedSheetBaseUrl(row.publishedSheetBaseUrl),
      monthlyLimit: row.monthlyLimit,
      activeYear: row.activeYear,
      monthGids: toStringRecord(row.monthGids),
    };
  },

  async updateConfig(
    satkerCode: string,
    adminId: string,
    input: UpdateHonorariumConfigInput,
  ): Promise<ResolvedHonorariumConfig> {
    const normalizedUrl = normalizePublishedSheetBaseUrl(input.publishedSheetBaseUrl);
    const existing = await this.getConfig(satkerCode);
    const nextGids = input.monthGids
      ? toStringRecord(input.monthGids)
      : existing.monthGids;

    const saved = await prisma.honorariumConfig.upsert({
      where: { satkerCode },
      update: {
        publishedSheetBaseUrl: normalizedUrl,
        monthlyLimit: input.monthlyLimit,
        activeYear: input.activeYear,
        monthGids: nextGids as Prisma.InputJsonValue,
        updatedBy: adminId,
      },
      create: {
        satkerCode,
        publishedSheetBaseUrl: normalizedUrl,
        monthlyLimit: input.monthlyLimit,
        activeYear: input.activeYear,
        monthGids: nextGids as Prisma.InputJsonValue,
        updatedBy: adminId,
      },
    });

    for (const key of sheetCache.keys()) {
      if (key.startsWith(`${satkerCode}:`)) {
        sheetCache.delete(key);
      }
    }

    await recordAuditLog({
      userId: adminId,
      action: 'HONORARIUM_CONFIG_UPDATED',
      entityType: 'honorarium_config',
      entityId: saved.id,
      metadata: {
        satkerCode,
        monthlyLimit: saved.monthlyLimit,
        activeYear: saved.activeYear,
      },
    });

    return {
      satkerCode: saved.satkerCode,
      publishedSheetBaseUrl: saved.publishedSheetBaseUrl,
      monthlyLimit: saved.monthlyLimit,
      activeYear: saved.activeYear,
      monthGids: toStringRecord(saved.monthGids),
    };
  },

  async getWorkerHonorarium(
    userId: string,
    satkerCode: string,
    monthParam?: string,
    refresh = false,
    now = new Date(),
  ) {
    const user = await prisma.user.findFirst({
      where: { id: userId, satkerCode, deletedAt: null },
      select: {
        id: true,
        name: true,
        googleEmail: true,
        mitraId: true,
        honorSheetName: true,
      },
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Akun petugas tidak ditemukan');
    }

    const config = await this.getConfig(satkerCode);
    const availableMonths = getAllowedMonthsForWorker(config.activeYear, now);

    let selectedMonth: string | null = null;
    if (monthParam) {
      const parsed = parseMonthKey(monthParam);
      if (!parsed) {
        throw new AppError(400, 'INVALID_MONTH', 'Format bulan tidak valid');
      }
      if (isFutureMonth(parsed.canonicalKey, now)) {
        throw new AppError(
          403,
          'FUTURE_MONTH_FORBIDDEN',
          'Data honorarium bulan mendatang belum dapat diakses',
        );
      }
      selectedMonth = parsed.canonicalKey;
    } else {
      selectedMonth =
        availableMonths.length > 0 ? availableMonths[availableMonths.length - 1] : null;
    }

    if (!selectedMonth) {
      return {
        month: null,
        year: config.activeYear,
        monthlyLimit: config.monthlyLimit,
        availableMonths,
        matched: false,
        locked: false,
        lockReason: null,
        previousMonth: null,
        missingPreviousActivities: [],
        sheetError: 'Belum ada bulan berjalan yang tersedia pada tahun aktif.',
        worker: user,
        record: null,
      };
    }

    const currentWita = getCurrentWitaYearMonth(now);
    const currentMonthKey = formatMonthKey(currentWita.year, currentWita.month);
    const prevYm = getPreviousYearMonth(currentWita.year, currentWita.month);
    const previousMonthKey = formatMonthKey(prevYm.year, prevYm.month);

    if (selectedMonth === currentMonthKey) {
      const { missingActivities } = await this.getMissingPreviousMonthActivities(
        userId,
        satkerCode,
        now,
      );
      if (missingActivities.length > 0) {
        return {
          month: selectedMonth,
          year: config.activeYear,
          monthlyLimit: config.monthlyLimit,
          availableMonths,
          matched: false,
          locked: true,
          lockReason: `Honorarium bulan ${selectedMonth} terkunci karena ${missingActivities.length} kegiatan bulan ${previousMonthKey} belum memiliki foto dokumentasi terunggah.`,
          previousMonth: previousMonthKey,
          missingPreviousActivities: missingActivities,
          sheetError: null,
          worker: user,
          record: null,
        };
      }
    }

    let rows: ParsedHonorariumRow[] = [];
    let sheetError: string | null = null;
    try {
      rows = await fetchAndParseMonthRows(config, selectedMonth, refresh);
    } catch (err) {
      sheetError =
        err instanceof Error
          ? err.message
          : 'Gagal mengambil data honorarium dari Google Sheets.';
    }

    const matchedRow =
      rows.find((row) => findMatchedUser(row, [user]) !== null) ?? null;

    return {
      month: selectedMonth,
      year: config.activeYear,
      monthlyLimit: config.monthlyLimit,
      availableMonths,
      matched: matchedRow !== null,
      locked: false,
      lockReason: null,
      previousMonth: selectedMonth === currentMonthKey ? previousMonthKey : null,
      missingPreviousActivities: [],
      sheetError,
      worker: user,
      record: matchedRow
        ? {
            nama: matchedRow.nama,
            totalHonor: matchedRow.totalHonor,
            totalKegiatan: matchedRow.totalKegiatan,
            status: matchedRow.status,
            remainingQuota: matchedRow.remainingQuota,
            excessAmount: matchedRow.excessAmount,
            activities: matchedRow.activities,
          }
        : null,
    };
  },

  async getAdminHonorarium(
    satkerCode: string,
    monthParam?: string,
    refresh = false,
    now = new Date(),
  ) {
    const config = await this.getConfig(satkerCode);
    const allYearMonths = getYearMonths(config.activeYear);
    const allowedMonths = getAllowedMonthsForWorker(config.activeYear, now);

    let selectedMonth: string;
    if (monthParam) {
      const parsed = parseMonthKey(monthParam);
      if (!parsed) {
        throw new AppError(400, 'INVALID_MONTH', 'Format bulan tidak valid');
      }
      selectedMonth = parsed.canonicalKey;
    } else {
      selectedMonth =
        allowedMonths.length > 0
          ? allowedMonths[allowedMonths.length - 1]
          : allYearMonths[0];
    }

    const users = await prisma.user.findMany({
      where: { satkerCode, deletedAt: null },
      select: {
        id: true,
        name: true,
        googleEmail: true,
        mitraId: true,
        honorSheetName: true,
        role: true,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });

    let rows: ParsedHonorariumRow[] = [];
    let sheetError: string | null = null;
    try {
      rows = await fetchAndParseMonthRows(config, selectedMonth, refresh);
    } catch (err) {
      sheetError =
        err instanceof Error
          ? err.message
          : 'Gagal mengambil data honorarium dari Google Sheets.';
    }

    const items = rows.map((row) => {
      const linked = findMatchedUser(row, users);
      return {
        ...row,
        linkedUser: linked
          ? {
              id: linked.id,
              name: linked.name,
              googleEmail: linked.googleEmail,
              mitraId: linked.mitraId,
              honorSheetName: linked.honorSheetName,
            }
          : null,
      };
    });

    const activeMitra = items.filter((item) => item.totalKegiatan > 0).length;
    const totalBudget = items.reduce((sum, item) => sum + item.totalHonor, 0);
    const exceedingCount = items.filter((item) => item.status === 'MELEBIHI').length;
    const safeCount = items.filter((item) => item.status === 'AMAN').length;
    const linkedAccountCount = items.filter((item) => item.linkedUser !== null).length;
    const emailColumnCount = items.filter((item) => Boolean(item.email)).length;

    return {
      month: selectedMonth,
      year: config.activeYear,
      monthlyLimit: config.monthlyLimit,
      isFutureMonth: isFutureMonth(selectedMonth, now),
      availableMonths: allYearMonths.map((key) => ({
        key,
        isFuture: isFutureMonth(key, now),
      })),
      summary: {
        totalMitra: items.length,
        activeMitra,
        totalBudget,
        averageHonor: activeMitra > 0 ? Math.round(totalBudget / activeMitra) : 0,
        exceedingCount,
        safeCount,
        linkedAccountCount,
        emailColumnCount,
      },
      items,
      sheetError,
    };
  },

  async syncUsersFromSheet(
    satkerCode: string,
    adminId: string,
    monthParam?: string,
    now = new Date(),
  ) {
    return this.syncSheetToDatabase(satkerCode, adminId, monthParam, now);
  },

  async syncSheetToDatabase(
    satkerCode: string,
    adminId: string,
    monthParam?: string,
    now = new Date(),
  ) {
    const config = await this.getConfig(satkerCode);
    const allYearMonths = getYearMonths(config.activeYear);
    const allowedMonths = getAllowedMonthsForWorker(config.activeYear, now);

    let selectedMonth: string;
    if (monthParam) {
      const parsed = parseMonthKey(monthParam);
      if (!parsed) {
        throw new AppError(400, 'INVALID_MONTH', 'Format bulan tidak valid');
      }
      selectedMonth = parsed.canonicalKey;
    } else {
      selectedMonth =
        allowedMonths.length > 0
          ? allowedMonths[allowedMonths.length - 1]
          : allYearMonths[0];
    }

    const parsedMonth = parseMonthKey(selectedMonth)!;
    const rows = await fetchAndParseMonthRows(config, selectedMonth, true);
    const uniqueByEmail = new Map<string, ParsedHonorariumRow>();
    for (const row of rows) {
      if (row.email && !uniqueByEmail.has(row.email)) {
        uniqueByEmail.set(row.email, row);
      }
    }

    let createdCount = 0;
    let linkedCount = 0;
    let alreadySyncedCount = 0;
    let skippedCount = 0;

    for (const [email, row] of uniqueByEmail.entries()) {
      const existing = await prisma.user.findUnique({ where: { googleEmail: email } });
      if (!existing) {
        await prisma.user.create({
          data: {
            googleEmail: email,
            name: row.nama,
            honorSheetName: row.nama,
            role: 'field_worker',
            satkerCode,
            isActive: true,
          },
        });
        createdCount++;
        continue;
      }

      if (existing.deletedAt === null && existing.satkerCode === satkerCode) {
        if (existing.honorSheetName !== row.nama) {
          await prisma.user.update({
            where: { id: existing.id },
            data: { honorSheetName: row.nama },
          });
          linkedCount++;
        } else {
          alreadySyncedCount++;
        }
      } else {
        skippedCount++;
      }
    }

    const satkerUsers = await prisma.user.findMany({
      where: { satkerCode, deletedAt: null, isActive: true },
      select: {
        id: true,
        name: true,
        googleEmail: true,
        mitraId: true,
        honorSheetName: true,
      },
    });

    const matchedRows: Array<{ row: ParsedHonorariumRow; userId: string }> = [];
    for (const row of rows) {
      if (row.activities.length === 0) continue;
      const matched = findMatchedUser(row, satkerUsers);
      if (matched) {
        matchedRows.push({ row, userId: matched.id });
      }
    }

    const activityStats = await ensureActivitiesAndAssignmentsForRows({
      satkerCode,
      selectedMonth,
      year: parsedMonth.year,
      monthNumber: parsedMonth.monthNumber,
      rows: matchedRows,
      actorAdminId: adminId,
    });

    await recordAuditLog({
      userId: adminId,
      action: 'HONORARIUM_SHEET_SYNCED',
      entityType: 'honorarium_sync',
      entityId: selectedMonth,
      metadata: {
        satkerCode,
        month: selectedMonth,
        totalWithEmail: uniqueByEmail.size,
        createdCount,
        linkedCount,
        alreadySyncedCount,
        skippedCount,
        ...activityStats,
      },
    });

    return {
      month: selectedMonth,
      totalWithEmail: uniqueByEmail.size,
      createdCount,
      linkedCount,
      alreadySyncedCount,
      skippedCount,
      ...activityStats,
    };
  },

  async provisionWorkerFromSheetByEmail(
    email: string,
    satkerCode: string,
    now = new Date(),
  ): Promise<User | null> {
    if (env.NODE_ENV === 'test' && !testFetcher) {
      return null;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const config = await this.getConfig(satkerCode);
    const allowedMonths = getAllowedMonthsForWorker(config.activeYear, now);
    const selectedMonth =
      allowedMonths.length > 0 ? allowedMonths[allowedMonths.length - 1] : null;
    if (!selectedMonth) return null;

    let rows: ParsedHonorariumRow[] = [];
    try {
      rows = await fetchAndParseMonthRows(config, selectedMonth, false);
    } catch {
      return null;
    }

    const matchedRow = rows.find((r) => r.email === normalizedEmail);
    if (!matchedRow) return null;

    const existing = await prisma.user.findUnique({
      where: { googleEmail: normalizedEmail },
    });
    if (existing) {
      return existing.deletedAt ? null : existing;
    }

    const createdUser = await prisma.user.create({
      data: {
        googleEmail: normalizedEmail,
        name: matchedRow.nama,
        honorSheetName: matchedRow.nama,
        role: 'field_worker',
        satkerCode,
        isActive: true,
      },
    });

    const parsedMonth = parseMonthKey(selectedMonth)!;
    const actorAdminId = (await resolveActorAdminId(satkerCode)) ?? createdUser.id;
    if (matchedRow.activities.length > 0) {
      await ensureActivitiesAndAssignmentsForRows({
        satkerCode,
        selectedMonth,
        year: parsedMonth.year,
        monthNumber: parsedMonth.monthNumber,
        rows: [{ row: matchedRow, userId: createdUser.id }],
        actorAdminId,
      });
    }

    await recordAuditLog({
      userId: createdUser.id,
      action: 'USER_AUTO_PROVISIONED_FROM_SHEET',
      entityType: 'user',
      entityId: createdUser.id,
      metadata: {
        googleEmail: normalizedEmail,
        name: matchedRow.nama,
        month: selectedMonth,
        satkerCode,
      },
    });

    return createdUser;
  },

  async getMissingPreviousMonthActivities(
    userId: string,
    satkerCode: string,
    now = new Date(),
  ) {
    const currentWita = getCurrentWitaYearMonth(now);
    const prev = getPreviousYearMonth(currentWita.year, currentWita.month);
    const previousMonth = formatMonthKey(prev.year, prev.month);

    try {
      await this.ensureWorkerSheetAssignmentsForMonth(userId, satkerCode, previousMonth);
    } catch {
      // Non-fatal jika sheet bulan lalu belum tersedia
    }

    const { startDate: prevStart, endDate: prevEnd } = getMonthDateRange(
      prev.year,
      prev.month,
    );
    const { startDate: curStart } = getMonthDateRange(
      currentWita.year,
      currentWita.month,
    );

    const rows = await activitiesRepository.listWorkerActivitiesInRange(
      userId,
      satkerCode,
      prevStart,
      prevEnd,
    );

    const missingActivities = rows
      .filter(
        (a) =>
          a.status !== 'cancelled' &&
          a.startDate < curStart &&
          a._count.photos === 0,
      )
      .map((a) => ({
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

    return {
      previousMonth,
      missingActivities,
    };
  },

  async ensureWorkerSheetAssignmentsForMonth(
    userId: string,
    satkerCode: string,
    monthKey: string,
  ): Promise<void> {
    if (env.NODE_ENV === 'test' && !testFetcher) {
      return;
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, satkerCode, deletedAt: null, isActive: true },
      select: {
        id: true,
        name: true,
        googleEmail: true,
        mitraId: true,
        honorSheetName: true,
      },
    });
    if (!user) return;

    const config = await this.getConfig(satkerCode);
    const parsedMonth = parseMonthKey(monthKey);
    if (!parsedMonth) return;

    let rows: ParsedHonorariumRow[] = [];
    try {
      rows = await fetchAndParseMonthRows(config, parsedMonth.canonicalKey, false);
    } catch {
      return;
    }

    const matchedRow = rows.find((r) => findMatchedUser(r, [user]) !== null);
    if (!matchedRow || matchedRow.activities.length === 0) return;

    const actorAdminId = (await resolveActorAdminId(satkerCode)) ?? user.id;
    await ensureActivitiesAndAssignmentsForRows({
      satkerCode,
      selectedMonth: parsedMonth.canonicalKey,
      year: parsedMonth.year,
      monthNumber: parsedMonth.monthNumber,
      rows: [{ row: matchedRow, userId: user.id }],
      actorAdminId,
    });
  },

  async ensureWorkerSheetAssignments(
    userId: string,
    satkerCode: string,
    now = new Date(),
  ): Promise<void> {
    if (env.NODE_ENV === 'test' && !testFetcher) {
      return;
    }

    const config = await this.getConfig(satkerCode);
    const allowedMonths = getAllowedMonthsForWorker(config.activeYear, now);
    const selectedMonth =
      allowedMonths.length > 0 ? allowedMonths[allowedMonths.length - 1] : null;
    if (!selectedMonth) return;

    await this.ensureWorkerSheetAssignmentsForMonth(userId, satkerCode, selectedMonth);
  },
};
