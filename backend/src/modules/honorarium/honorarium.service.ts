import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/response';
import {
  DEFAULT_ACTIVE_YEAR,
  DEFAULT_MONTH_GIDS,
  DEFAULT_MONTHLY_LIMIT,
  DEFAULT_PUBLISHED_SHEET_BASE,
  getAllowedMonthsForWorker,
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

export function clearHonorariumCache(): void {
  sheetCache.clear();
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
        sheetError: 'Belum ada bulan berjalan yang tersedia pada tahun aktif.',
        worker: user,
        record: null,
      };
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

    await recordAuditLog({
      userId: adminId,
      action: 'HONORARIUM_USERS_SYNCED',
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
      },
    });

    return {
      month: selectedMonth,
      totalWithEmail: uniqueByEmail.size,
      createdCount,
      linkedCount,
      alreadySyncedCount,
      skippedCount,
    };
  },
};
