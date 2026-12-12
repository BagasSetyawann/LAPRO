import crypto from 'crypto';

export const DEFAULT_PUBLISHED_SHEET_BASE =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vT_IPhNskFG-j5LVvtgiwNsuAmSPZaO9T500rjqajkghYWCBgaI3raXPd0o122Jq1xn4iFm0CXOOY1O';

export const DEFAULT_MONTHLY_LIMIT = 3108000;
export const DEFAULT_ACTIVE_YEAR = 2026;

export const INDONESIAN_MONTHS = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
] as const;

export const DEFAULT_MONTH_GIDS: Record<string, string> = {
  'JANUARI 2026': '1202138463',
  'FEBRUARI 2026': '993347180',
  'MARET 2026': '1247206189',
  'APRIL 2026': '1255539316',
  'MEI 2026': '2033917721',
  'JUNI 2026': '257103065',
  'JULI 2026': '761766670',
  'AGUSTUS 2026': '1441140252',
  'SEPTEMBER 2026': '834130802',
  'OKTOBER 2026': '533413725',
  'NOVEMBER 2026': '263818052',
  'DESEMBER 2026': '1872506315',
};

export interface ParsedHonorariumActivity {
  name: string;
  volume: number;
  nominal: number;
  honorPerActivity: number;
}

export interface ParsedHonorariumRow {
  nama: string;
  email: string | null;
  totalHonor: number;
  totalKegiatan: number;
  status: 'AMAN' | 'MELEBIHI';
  remainingQuota: number;
  excessAmount: number;
  activities: ParsedHonorariumActivity[];
}

function normalizeHeader(val: unknown): string {
  return val === null || val === undefined
    ? ''
    : val.toString().trim().replace(/\s+/g, ' ').toUpperCase();
}

export function normalizePersonName(val: string): string {
  return val
    .toLowerCase()
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePublishedSheetBaseUrl(rawUrl: string): string {
  let cleaned = rawUrl.trim();
  cleaned = cleaned.replace(/\/pubhtml.*$/i, '');
  cleaned = cleaned.replace(/\/pub\?.*$/i, '');
  cleaned = cleaned.replace(/\/pub$/i, '');
  cleaned = cleaned.replace(/\/+$/, '');
  return cleaned;
}

export function getYearMonths(year: number): string[] {
  return INDONESIAN_MONTHS.map((m) => `${m} ${year}`);
}

export function formatMonthKey(year: number, month: number): string {
  const safeIdx = Math.min(Math.max(1, month), 12) - 1;
  return `${INDONESIAN_MONTHS[safeIdx]} ${year}`;
}

export function getPreviousYearMonth(year: number, month: number): { year: number; month: number } {
  if (month <= 1) {
    return { year: year - 1, month: 12 };
  }
  return { year, month: month - 1 };
}

export function getCurrentWitaYearMonth(now = new Date()): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);

  const yearPart = parts.find((p) => p.type === 'year')?.value;
  const monthPart = parts.find((p) => p.type === 'month')?.value;
  return {
    year: Number(yearPart ?? now.getUTCFullYear()),
    month: Number(monthPart ?? now.getUTCMonth() + 1),
  };
}

export function parseMonthKey(
  raw: string,
): { monthNumber: number; year: number; canonicalKey: string } | null {
  const cleaned = raw.trim().replace(/\s+/g, ' ').toUpperCase();
  if (!cleaned) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})$/.exec(cleaned);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthNumber = Number(isoMatch[2]);
    if (monthNumber >= 1 && monthNumber <= 12 && year >= 2000 && year <= 2199) {
      return {
        monthNumber,
        year,
        canonicalKey: `${INDONESIAN_MONTHS[monthNumber - 1]} ${year}`,
      };
    }
    return null;
  }

  const nameMatch = /^([A-Z]+)\s+(\d{4})$/.exec(cleaned);
  if (nameMatch) {
    const monthIdx = INDONESIAN_MONTHS.indexOf(
      nameMatch[1] as (typeof INDONESIAN_MONTHS)[number],
    );
    const year = Number(nameMatch[2]);
    if (monthIdx !== -1 && year >= 2000 && year <= 2199) {
      return {
        monthNumber: monthIdx + 1,
        year,
        canonicalKey: `${INDONESIAN_MONTHS[monthIdx]} ${year}`,
      };
    }
  }

  return null;
}

export function isFutureMonth(monthKey: string, now = new Date()): boolean {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) return true;
  const current = getCurrentWitaYearMonth(now);
  if (parsed.year > current.year) return true;
  if (parsed.year < current.year) return false;
  return parsed.monthNumber > current.month;
}

export function getAllowedMonthsForWorker(year: number, now = new Date()): string[] {
  return getYearMonths(year).filter((monthKey) => !isFutureMonth(monthKey, now));
}

export function parsePublishedTabs(html: string): Map<string, string> {
  const tabs = new Map<string, string>();
  const itemRegex = /items\.push\(\{name:\s*"([^"]+)",[\s\S]*?gid:\s*"(\d+)"/g;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(html)) !== null) {
    tabs.set(normalizeHeader(match[1]), match[2]);
  }
  return tabs;
}

export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (text[i + 1] === '\n') {
        i++;
      }
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function parseSheetNumber(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const raw = val.toString().trim();
  if (!raw || raw.startsWith('#') || raw === '-' || /^Rp\s*-$/i.test(raw)) return 0;

  const isNegative = raw.includes('-');
  let cleaned = raw.replace(/[^0-9.,]/g, '');
  if (!cleaned) return 0;

  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned) && (cleaned.split('.').length > 2 || /rp/i.test(raw))) {
    cleaned = cleaned.replace(/\./g, '');
  } else if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    cleaned = cleaned.replace(',', '.');
  }

  const num = parseFloat(cleaned);
  if (Number.isNaN(num)) return 0;
  return isNegative ? -Math.abs(num) : num;
}

function findColumnIndex(row: string[], targetUpper: string, startIdx = 0): number {
  for (let i = startIdx; i < row.length; i++) {
    if (normalizeHeader(row[i]) === targetUpper) return i;
  }
  return -1;
}

function findFirstHeaderRow(data: string[][]): number {
  const scanLimit = Math.min(15, data.length);
  for (let i = 0; i < scanLimit; i++) {
    const row = data[i];
    if (
      row &&
      row.length > 1 &&
      normalizeHeader(row[0]) === 'NO' &&
      normalizeHeader(row[1]) === 'NAMA'
    ) {
      return i;
    }
  }
  return -1;
}

function findMatchingRightColumn(
  subHeaderRow: string[],
  rawName: string,
  startIdx: number,
  endIdx: number,
  usedCols: Set<number>,
): number {
  const normalizedTarget = normalizeHeader(rawName);
  for (let j = startIdx; j < endIdx; j++) {
    if (!usedCols.has(j) && subHeaderRow[j] === rawName) return j;
  }
  for (let j = startIdx; j < endIdx; j++) {
    if (!usedCols.has(j) && normalizeHeader(subHeaderRow[j]) === normalizedTarget) return j;
  }
  return -1;
}

function buildActivityMapping(
  subHeaderRow: string[],
  leftNamaIdx: number,
  rightNamaIdx: number,
  honorSectionEnd: number,
  ignoredCols: Set<number>,
) {
  const mapping: Array<{ name: string; volIdx: number; honorIdx: number }> = [];
  const usedRightCols = new Set<number>(ignoredCols);

  for (let i = leftNamaIdx + 1; i < rightNamaIdx; i++) {
    if (ignoredCols.has(i)) continue;
    const actName = subHeaderRow[i];
    if (!actName) continue;

    const honorIdx = findMatchingRightColumn(
      subHeaderRow,
      actName,
      rightNamaIdx + 1,
      honorSectionEnd,
      usedRightCols,
    );
    if (honorIdx !== -1) usedRightCols.add(honorIdx);

    mapping.push({
      name: actName,
      volIdx: i,
      honorIdx,
    });
  }

  return mapping;
}

const EMAIL_HEADER_CANDIDATES = new Set([
  'EMAIL',
  'E-MAIL',
  'EMAIL GOOGLE',
  'GOOGLE EMAIL',
  'GMAIL',
  'AKUN GOOGLE',
  'EMAIL MITRA',
  'EMAIL PETUGAS',
]);

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function findEmailColumns(headerRow: string[], subHeaderRow: string[]): number[] {
  const seen = new Set<number>();
  const cols: number[] = [];
  for (const row of [headerRow, subHeaderRow]) {
    for (let i = 0; i < row.length; i++) {
      if (!seen.has(i) && EMAIL_HEADER_CANDIDATES.has(normalizeHeader(row[i]))) {
        seen.add(i);
        cols.push(i);
      }
    }
  }
  return cols;
}

export function parseHonorariumSheet(
  data: string[][],
  monthlyLimit: number = DEFAULT_MONTHLY_LIMIT,
): ParsedHonorariumRow[] {
  if (!Array.isArray(data) || data.length === 0) return [];

  const headerRowIndex = findFirstHeaderRow(data);
  if (headerRowIndex === -1 || data.length <= headerRowIndex + 1) return [];

  const headerRow = data[headerRowIndex].map((h) => (h ? h.toString().trim() : ''));
  const subHeaderRow = data[headerRowIndex + 1].map((h) => (h ? h.toString().trim() : ''));

  const leftNamaIdx = findColumnIndex(headerRow, 'NAMA');
  const rightNamaIdx =
    leftNamaIdx !== -1 ? findColumnIndex(headerRow, 'NAMA', leftNamaIdx + 1) : -1;

  if (leftNamaIdx === -1 || rightNamaIdx === -1) {
    return [];
  }

  const totalColIdx = findColumnIndex(headerRow, 'TOTAL', rightNamaIdx + 1);
  const honorSectionEnd = totalColIdx !== -1 ? totalColIdx : subHeaderRow.length;
  const emailCols = findEmailColumns(headerRow, subHeaderRow);
  const ignoredCols = new Set<number>(emailCols);
  const activityMapping = buildActivityMapping(
    subHeaderRow,
    leftNamaIdx,
    rightNamaIdx,
    honorSectionEnd,
    ignoredCols,
  );

  const parsedData: ParsedHonorariumRow[] = [];

  for (let i = headerRowIndex + 2; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length === 0) continue;

    const firstCell = normalizeHeader(row[0]);
    if (firstCell === 'TOTAL') break;
    if (firstCell === 'NO' && normalizeHeader(row[1]) === 'NAMA') break;

    const nama = row[leftNamaIdx] ? row[leftNamaIdx].toString().trim() : '';
    if (!nama) continue;

    let email: string | null = null;
    for (const colIdx of emailCols) {
      if (colIdx < row.length) {
        const candidate = row[colIdx]?.toString().trim().toLowerCase() ?? '';
        if (SIMPLE_EMAIL_REGEX.test(candidate)) {
          email = candidate;
          break;
        }
      }
    }

    const activities: ParsedHonorariumActivity[] = [];
    for (const act of activityMapping) {
      const volume = parseSheetNumber(row[act.volIdx]);
      if (volume > 0) {
        const nominal = act.honorIdx !== -1 ? parseSheetNumber(row[act.honorIdx]) : 0;
        activities.push({
          name: act.name,
          volume,
          nominal,
          honorPerActivity: nominal / volume,
        });
      }
    }

    const totalHonor = activities.reduce((sum, act) => sum + act.nominal, 0);
    const diff = totalHonor - monthlyLimit;
    const status: 'AMAN' | 'MELEBIHI' = diff > 0 ? 'MELEBIHI' : 'AMAN';
    const remainingQuota = diff < 0 ? Math.abs(diff) : 0;
    const excessAmount = diff > 0 ? diff : 0;

    parsedData.push({
      nama,
      email,
      totalHonor,
      totalKegiatan: activities.length,
      status,
      remainingQuota,
      excessAmount,
      activities,
    });
  }

  return parsedData;
}

export function buildSheetActivityCode(
  satkerCode: string,
  year: number,
  monthNumber: number,
  activityName: string,
): string {
  const ym = `${year}${String(monthNumber).padStart(2, '0')}`;
  const slug =
    activityName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'KEGIATAN';
  const prefix = `${satkerCode}-${ym}-`;
  if (prefix.length + slug.length <= 64) {
    return `${prefix}${slug}`;
  }
  const shortHash = crypto
    .createHash('sha256')
    .update(activityName.trim().toUpperCase())
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  const maxSlugLen = Math.max(4, 64 - prefix.length - 5);
  return `${prefix}${slug.slice(0, maxSlugLen).replace(/-+$/, '')}-${shortHash}`;
}

export function getMonthDateRange(
  year: number,
  monthNumber: number,
): { startDate: Date; endDate: Date } {
  return {
    startDate: new Date(Date.UTC(year, monthNumber - 1, 1)),
    endDate: new Date(Date.UTC(year, monthNumber, 0)),
  };
}
