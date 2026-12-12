import archiver from 'archiver';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { Prisma, VerificationStatus } from '@prisma/client';
import { Response } from 'express';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { getObjectBuffer, headObject } from '../../config/s3';
import { parseMonthKey } from '../honorarium/honorarium.parser';
import { ReportsQuery } from './reports.schema';

async function fetchReportData(satkerCode: string, query: ReportsQuery) {
  const dateFilter: Prisma.DateTimeFilter = {};
  if (query.dateFrom || query.dateTo) {
    if (query.dateFrom) dateFilter.gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
    if (query.dateTo) dateFilter.lte = new Date(`${query.dateTo}T23:59:59.999Z`);
  } else if (query.month) {
    const parsedMonth = parseMonthKey(query.month);
    if (parsedMonth) {
      const startUtc = new Date(
        Date.UTC(parsedMonth.year, parsedMonth.monthNumber - 1, 1) - 8 * 60 * 60 * 1000,
      );
      const endUtc = new Date(
        Date.UTC(parsedMonth.year, parsedMonth.monthNumber, 1) - 8 * 60 * 60 * 1000 - 1,
      );
      dateFilter.gte = startUtc;
      dateFilter.lte = endUtc;
    }
  }

  const hasDateRange = Boolean(dateFilter.gte || dateFilter.lte);

  const photoWhere: Prisma.PhotoWhereInput = {
    uploadStatus: 'uploaded',
    activity: { satkerCode, deletedAt: null },
    ...(query.activityId ? { activityId: query.activityId } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.verificationStatus
      ? { verificationStatus: query.verificationStatus as VerificationStatus }
      : {}),
    ...(hasDateRange ? { capturedAt: dateFilter } : {}),
  };

  const [photos, activities, workers] = await Promise.all([
    prisma.photo.findMany({
      where: photoWhere,
      include: {
        user: { select: { id: true, name: true, googleEmail: true, mitraId: true } },
        activity: { select: { id: true, activityCode: true, name: true } },
        reviews: {
          include: { reviewer: { select: { name: true } } },
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { capturedAt: 'desc' },
    }),
    prisma.activity.findMany({
      where: {
        satkerCode,
        deletedAt: null,
        ...(query.activityId ? { id: query.activityId } : {}),
      },
      include: {
        _count: {
          select: {
            assignments: { where: { revokedAt: null } },
          },
        },
      },
      orderBy: { startDate: 'desc' },
    }),
    prisma.user.findMany({
      where: { satkerCode, role: 'field_worker', deletedAt: null },
      orderBy: { name: 'asc' },
    }),
  ]);

  const byActivity = activities.map((act) => {
    const actPhotos = photos.filter((p) => p.activityId === act.id);
    return {
      activityId: act.id,
      activityCode: act.activityCode,
      activityName: act.name,
      status: act.status,
      startDate: act.startDate.toISOString().slice(0, 10),
      endDate: act.endDate.toISOString().slice(0, 10),
      assignedWorkers: act._count.assignments,
      totalPhotos: actPhotos.length,
      pending: actPhotos.filter((p) => p.verificationStatus === 'pending').length,
      accepted: actPhotos.filter((p) => p.verificationStatus === 'accepted').length,
      rejected: actPhotos.filter((p) => p.verificationStatus === 'rejected').length,
    };
  });

  const byWorker = workers.map((w) => {
    const wPhotos = photos.filter((p) => p.userId === w.id);
    return {
      userId: w.id,
      mitraId: w.mitraId,
      name: w.name,
      email: w.googleEmail,
      isActive: w.isActive,
      totalPhotos: wPhotos.length,
      pending: wPhotos.filter((p) => p.verificationStatus === 'pending').length,
      accepted: wPhotos.filter((p) => p.verificationStatus === 'accepted').length,
      rejected: wPhotos.filter((p) => p.verificationStatus === 'rejected').length,
    };
  });

  const statusTotals = {
    total: photos.length,
    pending: photos.filter((p) => p.verificationStatus === 'pending').length,
    accepted: photos.filter((p) => p.verificationStatus === 'accepted').length,
    rejected: photos.filter((p) => p.verificationStatus === 'rejected').length,
  };

  return {
    satkerCode,
    satkerName:
      satkerCode === env.DEFAULT_SATKER_CODE
        ? env.DEFAULT_SATKER_NAME
        : `BPS Satker ${satkerCode}`,
    generatedAt: new Date().toISOString(),
    statusTotals,
    byActivity,
    byWorker,
    photos,
  };
}

export const reportsService = {
  async getSummary(satkerCode: string, query: ReportsQuery) {
    const report = await fetchReportData(satkerCode, query);
    return {
      satkerCode: report.satkerCode,
      satkerName: report.satkerName,
      generatedAt: report.generatedAt,
      statusTotals: report.statusTotals,
      byActivity: report.byActivity,
      byWorker: report.byWorker,
      recentRows: report.photos.slice(0, 50).map((p) => ({
        id: p.id,
        activityCode: p.activity.activityCode,
        activityName: p.activity.name,
        workerName: p.user.name,
        mitraId: p.user.mitraId,
        capturedAt: p.capturedAt,
        latitude: p.latitude,
        longitude: p.longitude,
        gpsAccuracy: p.gpsAccuracy,
        verificationStatus: p.verificationStatus,
        lastReviewNote: p.reviews[0]?.notes ?? null,
      })),
    };
  },

  async streamPdf(res: Response, satkerCode: string, query: ReportsQuery): Promise<void> {
    const report = await fetchReportData(satkerCode, query);
    const filename = `LAPRO_${satkerCode}_Laporan_${new Date().toISOString().slice(0, 10)}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    doc.pipe(res);

    doc.fontSize(15).font('Helvetica-Bold').text('LAPORAN DOKUMENTASI KEGIATAN PRODUKSI (LAPRO)');
    doc.fontSize(11).font('Helvetica').text(`${report.satkerName} (Kode Satker: ${report.satkerCode})`);
    doc.fontSize(9).text(`Dicetak pada: ${report.generatedAt}`);
    doc.moveDown(1);

    doc.fontSize(11).font('Helvetica-Bold').text('Ringkasan Status Pemeriksaan');
    doc.fontSize(10).font('Helvetica').text(
      `Total Foto: ${report.statusTotals.total}  |  Menunggu: ${report.statusTotals.pending}  |  Diterima: ${report.statusTotals.accepted}  |  Ditolak: ${report.statusTotals.rejected}`,
    );
    doc.moveDown(1);

    doc.fontSize(11).font('Helvetica-Bold').text('Rekapitulasi Per Kegiatan');
    doc.moveDown(0.3);
    for (const act of report.byActivity) {
      doc
        .fontSize(9.5)
        .font('Helvetica-Bold')
        .text(`[${act.activityCode}] ${act.activityName} (${act.status})`);
      doc
        .fontSize(9)
        .font('Helvetica')
        .text(
          `Periode: ${act.startDate} s.d. ${act.endDate} | Petugas: ${act.assignedWorkers} | Foto: ${act.totalPhotos} (Diterima: ${act.accepted}, Ditolak: ${act.rejected}, Pending: ${act.pending})`,
        );
      doc.moveDown(0.4);
    }

    doc.moveDown(0.6);
    doc.fontSize(11).font('Helvetica-Bold').text('Rekapitulasi Per Petugas Lapangan');
    doc.moveDown(0.3);
    for (const w of report.byWorker) {
      doc
        .fontSize(9)
        .font('Helvetica')
        .text(
          `${w.name} (${w.mitraId || '-'}) — Total: ${w.totalPhotos}, Diterima: ${w.accepted}, Ditolak: ${w.rejected}, Pending: ${w.pending}`,
        );
    }

    doc.moveDown(0.8);
    doc.fontSize(11).font('Helvetica-Bold').text('Daftar Dokumentasi Terkini (Maks. 30 Baris)');
    doc.moveDown(0.3);
    for (const p of report.photos.slice(0, 30)) {
      doc
        .fontSize(8.5)
        .font('Helvetica')
        .text(
          `${p.capturedAt.toISOString()} | ${p.activity.activityCode} | ${p.user.name} | Lat ${p.latitude.toFixed(5)}, Lng ${p.longitude.toFixed(5)} (±${p.gpsAccuracy.toFixed(1)}m) | ${p.verificationStatus.toUpperCase()}`,
        );
    }

    doc.end();
  },

  async streamExcel(res: Response, satkerCode: string, query: ReportsQuery): Promise<void> {
    const report = await fetchReportData(satkerCode, query);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'LAPRO System';
    workbook.created = new Date();

    const actSheet = workbook.addWorksheet('Rekap Kegiatan');
    actSheet.columns = [
      { header: 'Kode Kegiatan', key: 'activityCode', width: 20 },
      { header: 'Nama Kegiatan', key: 'activityName', width: 34 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Mulai', key: 'startDate', width: 14 },
      { header: 'Selesai', key: 'endDate', width: 14 },
      { header: 'Petugas', key: 'assignedWorkers', width: 12 },
      { header: 'Total Foto', key: 'totalPhotos', width: 12 },
      { header: 'Diterima', key: 'accepted', width: 12 },
      { header: 'Ditolak', key: 'rejected', width: 12 },
      { header: 'Pending', key: 'pending', width: 12 },
    ];
    actSheet.addRows(report.byActivity);

    const workerSheet = workbook.addWorksheet('Rekap Petugas');
    workerSheet.columns = [
      { header: 'ID Mitra', key: 'mitraId', width: 16 },
      { header: 'Nama Petugas', key: 'name', width: 28 },
      { header: 'Email Google', key: 'email', width: 30 },
      { header: 'Aktif', key: 'isActive', width: 10 },
      { header: 'Total Foto', key: 'totalPhotos', width: 12 },
      { header: 'Diterima', key: 'accepted', width: 12 },
      { header: 'Ditolak', key: 'rejected', width: 12 },
      { header: 'Pending', key: 'pending', width: 12 },
    ];
    workerSheet.addRows(report.byWorker);

    const photoSheet = workbook.addWorksheet('Daftar Dokumentasi');
    photoSheet.columns = [
      { header: 'UUID Foto', key: 'id', width: 38 },
      { header: 'Kode Kegiatan', key: 'activityCode', width: 20 },
      { header: 'Nama Petugas', key: 'workerName', width: 24 },
      { header: 'Waktu Pengambilan', key: 'capturedAt', width: 24 },
      { header: 'Latitude', key: 'latitude', width: 14 },
      { header: 'Longitude', key: 'longitude', width: 14 },
      { header: 'Akurasi GPS (m)', key: 'gpsAccuracy', width: 16 },
      { header: 'Status Pemeriksaan', key: 'verificationStatus', width: 18 },
      { header: 'SHA-256 Hash', key: 'fileHash', width: 66 },
      { header: 'Catatan Pemeriksa', key: 'notes', width: 32 },
    ];
    photoSheet.addRows(
      report.photos.map((p) => ({
        id: p.id,
        activityCode: p.activity.activityCode,
        workerName: p.user.name,
        capturedAt: p.capturedAt.toISOString(),
        latitude: p.latitude,
        longitude: p.longitude,
        gpsAccuracy: p.gpsAccuracy,
        verificationStatus: p.verificationStatus,
        fileHash: p.fileHash,
        notes: p.reviews[0]?.notes ?? '',
      })),
    );

    const filename = `LAPRO_${satkerCode}_Rekap_${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    res.end();
  },

  async streamZip(res: Response, satkerCode: string, query: ReportsQuery): Promise<void> {
    const report = await fetchReportData(satkerCode, query);
    const parsedMonth = query.month ? parseMonthKey(query.month) : null;
    const monthSlug = parsedMonth
      ? parsedMonth.canonicalKey.replace(/\s+/g, '_')
      : new Date().toISOString().slice(0, 10);

    let filename = `LAPRO_${satkerCode}_Arsip_Foto_${monthSlug}.zip`;
    if (query.activityId && report.byActivity[0]) {
      const safeCode = report.byActivity[0].activityCode.replace(/[^A-Za-z0-9_-]+/g, '_');
      filename = `LAPRO_${satkerCode}_${safeCode}_${monthSlug}.zip`;
    } else if (parsedMonth) {
      filename = `LAPRO_${satkerCode}_Foto_${monthSlug}.zip`;
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.pipe(res);

    const csvLines = [
      'id,activity_code,worker_name,captured_at,latitude,longitude,gps_accuracy,verification_status,file_hash',
      ...report.photos.map(
        (p) =>
          `"${p.id}","${p.activity.activityCode}","${p.user.name.replace(/"/g, '""')}","${p.capturedAt.toISOString()}",${p.latitude},${p.longitude},${p.gpsAccuracy},"${p.verificationStatus}","${p.fileHash}"`,
      ),
    ];
    archive.append(csvLines.join('\n'), { name: 'manifest.csv' });

    const sortedPhotos = [...report.photos].sort(
      (a, b) => a.capturedAt.getTime() - b.capturedAt.getTime(),
    );
    const photoCounters = new Map<string, number>();

    const sanitizeFilenamePart = (value: string, fallback: string) =>
      value
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .replace(/^_+|_+$/g, '') || fallback;

    for (const p of sortedPhotos) {
      const counterKey = `${p.userId}:${p.activityId}`;
      const photoNo = (photoCounters.get(counterKey) ?? 0) + 1;
      photoCounters.set(counterKey, photoNo);

      const safeWorker = sanitizeFilenamePart(p.user.name, 'Petugas');
      const safeActivity = sanitizeFilenamePart(p.activity.name, p.activity.activityCode);
      const basePath = `${p.activity.activityCode}/${safeWorker}_${safeActivity}_${photoNo}`;

      if (query.photoType === 'watermarked' || query.photoType === 'both') {
        const exists = await headObject(p.watermarkedKey);
        if (exists.exists) {
          const buf = await getObjectBuffer(p.watermarkedKey);
          archive.append(buf, {
            name: query.photoType === 'both' ? `${basePath}_watermark.jpg` : `${basePath}.jpg`,
          });
        }
      }
      if (query.photoType === 'original' || query.photoType === 'both') {
        const exists = await headObject(p.originalKey);
        if (exists.exists) {
          const buf = await getObjectBuffer(p.originalKey);
          archive.append(buf, {
            name: query.photoType === 'both' ? `${basePath}_original.jpg` : `${basePath}.jpg`,
          });
        }
      }
    }

    await archive.finalize();
  },
};
