import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { putObjectBuffer } from '../src/config/s3';
import { hashPassword } from '../src/utils/password';
import { authService } from '../src/modules/auth/auth.service';
import {
  buildSheetActivityCode,
  formatMonthKey,
  getAllowedMonthsForWorker,
  getCurrentWitaYearMonth,
  getMonthDateRange,
  getPreviousYearMonth,
  isFutureMonth,
  parseCsv,
  parseHonorariumSheet,
} from '../src/modules/honorarium/honorarium.parser';
import { setHonorariumFetcherForTest } from '../src/modules/honorarium/honorarium.service';

const SAMPLE_DASHPROD_CSV = `,,,,,,,,,,,,,,,,,,,,,,,,,KSA PADI,KSA JAGUNG,LPTB,SEDAPP BULANAN,UBINAN PADI,UBINAN PALAWIJA,PIT,PPTPI,,,VIMK TW 4,IBS TW 4,GALIAN TW 4,AIR BERSIH TW 4,,,,,,,,,,,,
,,,,,,,,,,,,,,,,,,,,,,,,,"110,000","56,000","57,000","62,000","81,000","81,000","53,000","53,000",,,"53,000","75,000","66,000","44,000",,,,,,,,,,,,
,,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,,,,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,,,,,,
NO,NAMA,JANUARI,,,,,,,,,,,,,,,,,,,,,NO,NAMA,JANUARI,,,,,,,,,,,,,,,,,,,,TOTAL,KELEBIHAN KONTRAK 1 BULAN,,,,
,,KSA PADI,KSA JAGUNG,LPTB,SEDAPP BULANAN,UBINAN PADI,UBINAN PALAWIJA,PIT,PPTPI,,,VIMK TW 4,IBS TW 4,GALIAN TW 4,AIR BERSIH TW 4,,,,,,,,,,KSA PADI,KSA JAGUNG,LPTB,SEDAPP BULANAN,UBINAN PADI,UBINAN PALAWIJA,PIT,PPTPI,,,VIMK TW 4,IBS TW 4,GALIAN TW 4,AIR BERSIH TW 4,,,,,,,,,,honor tim lain,,
1,Sueb,4,7,,,,,,,,,,,,,,,,,,,,1,Sueb,"440,000","392,000",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,"832,000",,,"597,000","1,429,000","1,679,000"
2,Sunik Frentiana,0,0,1,,,,,,,,35,,,,,,,,,,,2,Sunik Frentiana,0,0,"57,000",0,0,0,0,0,0,0,"1,855,000",0,0,0,0,0,0,0,0,0,"1,912,000",,,"1,037,000","2,949,000","-159,000"
3,Budi Santoso,20,25,,,,,,,,,,,,,,,,,,,,3,Budi Santoso,"2,200,000","1,400,000",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,"3,600,000",,,"0","3,600,000","-492,000"
TOTAL,,24,32,1,0,0,0,0,0,0,0,35,0,0,0,0,0,0,0,0,0,,,TOTAL,"2,640,000","1,792,000","57,000",0,0,0,0,0,0,0,"1,855,000",0,0,0,0,0,0,0,0,0,"6,344,000",,,,,`;

describe('Honorarium Parser & WITA Month Guard', () => {
  it('parses Dashprod top-table CSV using Opsi A monthly limit rules', () => {
    const table = parseCsv(SAMPLE_DASHPROD_CSV);
    const parsed = parseHonorariumSheet(table, 3108000);

    expect(parsed).toHaveLength(3);

    const sueb = parsed[0];
    expect(sueb.nama).toBe('Sueb');
    expect(sueb.totalHonor).toBe(832000);
    expect(sueb.totalKegiatan).toBe(2);
    expect(sueb.status).toBe('AMAN');
    expect(sueb.remainingQuota).toBe(3108000 - 832000);
    expect(sueb.activities).toEqual([
      { name: 'KSA PADI', volume: 4, nominal: 440000, honorPerActivity: 110000 },
      { name: 'KSA JAGUNG', volume: 7, nominal: 392000, honorPerActivity: 56000 },
    ]);

    const budi = parsed[2];
    expect(budi.nama).toBe('Budi Santoso');
    expect(budi.totalHonor).toBe(3600000);
    expect(budi.status).toBe('MELEBIHI');
    expect(budi.excessAmount).toBe(492000);
  });

  it('extracts EMAIL column cleanly whether placed next to NAMA or after TOTAL', () => {
    const csvWithMiddleAndRightEmails = `NO,NAMA,EMAIL,JANUARI,,NO,NAMA,JANUARI,,TOTAL,EMAIL
,,EMAIL,KSA PADI,KSA JAGUNG,,,KSA PADI,KSA JAGUNG,,
1,Sueb,sueb.7208@gmail.com,4,0,1,Sueb,"440,000",0,"440,000",
2,Sunik Frentiana,,0,2,2,Sunik Frentiana,0,"112,000","112,000",sunik@gmail.com
TOTAL,,,4,2,TOTAL,"440,000","112,000","552,000",`;

    const parsed = parseHonorariumSheet(parseCsv(csvWithMiddleAndRightEmails), 3108000);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].email).toBe('sueb.7208@gmail.com');
    expect(parsed[0].activities).toHaveLength(1);
    expect(parsed[0].totalHonor).toBe(440000);
    expect(parsed[1].email).toBe('sunik@gmail.com');
    expect(parsed[1].activities).toHaveLength(1);
    expect(parsed[1].totalHonor).toBe(112000);
  });

  it('blocks future months and exposes only up to current WITA month for workers', () => {
    // 2026-06-15T12:00:00+08:00 (WITA)
    const midJuneWita = new Date('2026-06-15T04:00:00Z');
    expect(isFutureMonth('JANUARI 2026', midJuneWita)).toBe(false);
    expect(isFutureMonth('JUNI 2026', midJuneWita)).toBe(false);
    expect(isFutureMonth('JULI 2026', midJuneWita)).toBe(true);
    expect(isFutureMonth('JANUARI 2027', midJuneWita)).toBe(true);

    const allowed = getAllowedMonthsForWorker(2026, midJuneWita);
    expect(allowed).toEqual([
      'JANUARI 2026',
      'FEBRUARI 2026',
      'MARET 2026',
      'APRIL 2026',
      'MEI 2026',
      'JUNI 2026',
    ]);
  });
});

describe('Honorarium API Privacy, Role Scope & Config Endpoints', () => {
  const app = createApp();
  let adminToken = '';
  let workerSuebToken = '';
  let workerSunikToken = '';

  beforeAll(async () => {
    await prisma.honorariumConfig.deleteMany();
    await prisma.mobileAuthAttempt.deleteMany();
    await prisma.photoReview.deleteMany();
    await prisma.photo.deleteMany();
    await prisma.activityAssignment.deleteMany();
    await prisma.syncBatch.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.deviceSession.deleteMany();
    await prisma.activity.deleteMany();
    await prisma.user.deleteMany();

    const pwHash = await hashPassword('lapro7208');

    await prisma.user.create({
      data: {
        googleEmail: 'admin.honor@bps7208.go.id',
        username: 'adminhonor',
        passwordHash: pwHash,
        name: 'Admin Honor 7208',
        role: 'admin_kabupaten',
        satkerCode: '7208',
        isActive: true,
      },
    });

    await prisma.user.create({
      data: {
        googleEmail: 'sueb.7208@gmail.com',
        username: 'sueb7208',
        passwordHash: pwHash,
        name: 'Sueb Lapro',
        honorSheetName: 'Sueb',
        role: 'field_worker',
        mitraId: 'MITRA-SUEB',
        satkerCode: '7208',
        isActive: true,
      },
    });

    await prisma.user.create({
      data: {
        googleEmail: 'sunik.7208@gmail.com',
        username: 'sunik7208',
        passwordHash: pwHash,
        name: 'Sunik Frentiana',
        role: 'field_worker',
        mitraId: 'MITRA-SUNIK',
        satkerCode: '7208',
        isActive: true,
      },
    });

    setHonorariumFetcherForTest(async () => SAMPLE_DASHPROD_CSV);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      username: 'adminhonor',
      password: 'lapro7208',
      platform: 'web',
    });
    adminToken = adminLogin.body.data.accessToken;

    const suebLogin = await request(app).post('/api/v1/auth/login').send({
      username: 'sueb7208',
      password: 'lapro7208',
      platform: 'android',
    });
    workerSuebToken = suebLogin.body.data.accessToken;

    const sunikLogin = await request(app).post('/api/v1/auth/login').send({
      username: 'sunik7208',
      password: 'lapro7208',
      platform: 'android',
    });
    workerSunikToken = sunikLogin.body.data.accessToken;
  });

  afterAll(async () => {
    setHonorariumFetcherForTest(null);
    await prisma.$disconnect();
  });

  it('returns ONLY the authenticated worker honorarium row and hides other workers', async () => {
    const res = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: 'JANUARI 2026' })
      .set('Authorization', `Bearer ${workerSuebToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.matched).toBe(true);
    expect(res.body.data.record.nama).toBe('Sueb');
    expect(res.body.data.record.totalHonor).toBe(832000);
    expect(JSON.stringify(res.body)).not.toContain('Sunik Frentiana');
    expect(JSON.stringify(res.body)).not.toContain('Budi Santoso');

    const resSunik = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: 'JANUARI 2026' })
      .set('Authorization', `Bearer ${workerSunikToken}`);

    expect(resSunik.status).toBe(200);
    expect(resSunik.body.data.record.nama).toBe('Sunik Frentiana');
    expect(resSunik.body.data.record.totalHonor).toBe(1912000);
    expect(JSON.stringify(resSunik.body)).not.toContain('Sueb');
  });

  it('forbids workers from requesting future months with 403 FUTURE_MONTH_FORBIDDEN', async () => {
    const res = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: 'DESEMBER 2099' })
      .set('Authorization', `Bearer ${workerSuebToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FUTURE_MONTH_FORBIDDEN');
  });

  it('provides full summary and account-linking info to Admin Kabupaten and forbids workers', async () => {
    const workerAttempt = await request(app)
      .get('/api/v1/admin/honorarium')
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(workerAttempt.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/v1/admin/honorarium')
      .query({ month: 'JANUARI 2026' })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.summary).toEqual({
      totalMitra: 3,
      activeMitra: 3,
      totalBudget: 6344000,
      averageHonor: Math.round(6344000 / 3),
      exceedingCount: 1,
      safeCount: 2,
      linkedAccountCount: 2,
      emailColumnCount: 0,
    });
    expect(adminRes.body.data.items).toHaveLength(3);
  });

  it('matches workers by sheet EMAIL column even with different LAPRO name and syncs new accounts', async () => {
    const csvWithEmails = `NO,NAMA,EMAIL,JANUARI,,NO,NAMA,JANUARI,,TOTAL
,,EMAIL,KSA PADI,KSA JAGUNG,,,KSA PADI,KSA JAGUNG,
1,Nama Berbeda Total,budi.sheet@gmail.com,5,0,1,Nama Berbeda Total,"550,000",0,"550,000"
2,Mitra Baru Sheet,mitrabaru.sheet@gmail.com,0,3,2,Mitra Baru Sheet,0,"168,000","168,000"
TOTAL,,,5,3,TOTAL,"550,000","168,000","718,000"`;

    const pwHash = await hashPassword('lapro7208');
    await prisma.user.create({
      data: {
        googleEmail: 'budi.sheet@gmail.com',
        username: 'budisheet',
        passwordHash: pwHash,
        name: 'Akun Budi Berbeda',
        role: 'field_worker',
        satkerCode: '7208',
        isActive: true,
      },
    });

    setHonorariumFetcherForTest(async () => csvWithEmails);

    const budiLogin = await request(app).post('/api/v1/auth/login').send({
      username: 'budisheet',
      password: 'lapro7208',
      platform: 'android',
    });
    const budiToken = budiLogin.body.data.accessToken;

    // 1. Worker matches purely via sheet EMAIL column despite name mismatch and null honorSheetName
    const budiRes = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: 'JANUARI 2026' })
      .set('Authorization', `Bearer ${budiToken}`);

    expect(budiRes.status).toBe(200);
    expect(budiRes.body.data.matched).toBe(true);
    expect(budiRes.body.data.record.nama).toBe('Nama Berbeda Total');
    expect(budiRes.body.data.record.totalHonor).toBe(550000);

    // 2. Sync users creates missing worker (mitrabaru.sheet@gmail.com) and links existing user
    const syncRes1 = await request(app)
      .post('/api/v1/admin/honorarium/sync-users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ month: 'JANUARI 2026' });

    expect(syncRes1.status).toBe(200);
    expect(syncRes1.body.data).toMatchObject({
      month: 'JANUARI 2026',
      totalWithEmail: 2,
      createdCount: 1,
      linkedCount: 1,
      alreadySyncedCount: 0,
      activitiesCreated: 2,
      assignmentsCreated: 2,
    });

    const syncedWorker = await prisma.user.findUnique({
      where: { googleEmail: 'mitrabaru.sheet@gmail.com' },
    });
    expect(syncedWorker?.name).toBe('Mitra Baru Sheet');
    expect(syncedWorker?.honorSheetName).toBe('Mitra Baru Sheet');
    expect(syncedWorker?.role).toBe('field_worker');

    // Verify activities and worker assignments were created automatically
    const ksaPadiAct = await prisma.activity.findUnique({
      where: { activityCode: buildSheetActivityCode('7208', 2026, 1, 'KSA PADI') },
      include: { assignments: { where: { revokedAt: null } } },
    });
    expect(ksaPadiAct?.name).toBe('KSA PADI (JANUARI 2026)');
    expect(ksaPadiAct?.status).toBe('active');
    expect(ksaPadiAct?.assignments).toHaveLength(1);

    const ksaJagungAct = await prisma.activity.findUnique({
      where: { activityCode: buildSheetActivityCode('7208', 2026, 1, 'KSA JAGUNG') },
      include: { assignments: { where: { revokedAt: null } } },
    });
    expect(ksaJagungAct?.assignments.map((a) => a.userId)).toContain(syncedWorker!.id);

    // 3. Re-running sync is idempotent
    const syncRes2 = await request(app)
      .post('/api/v1/admin/honorarium/sync')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ month: 'JANUARI 2026' });

    expect(syncRes2.status).toBe(200);
    expect(syncRes2.body.data).toMatchObject({
      createdCount: 0,
      linkedCount: 0,
      alreadySyncedCount: 2,
      activitiesCreated: 0,
      assignmentsCreated: 0,
    });

    // 4. Auto-provisioning on Google Sign-In for email in sheet (even if not in DB yet)
    const csvAutoProvision = `NO,NAMA,EMAIL,BULAN,,NO,NAMA,BULAN,,TOTAL
,,EMAIL,UBINAN PADI,,,UBINAN PADI,
1,Siti Rahmawati,siti.auto@gmail.com,3,1,Siti Rahmawati,"243,000","243,000"
TOTAL,,,3,TOTAL,"243,000","243,000"`;
    setHonorariumFetcherForTest(async () => csvAutoProvision);

    const origVerify = authService.verifyTokenFn;
    authService.verifyTokenFn = async (token: string) => {
      if (token === 'google-auto-siti') {
        return {
          sub: 'sub-siti-auto',
          email: 'siti.auto@gmail.com',
          emailVerified: true,
          name: 'Siti Google Display',
        };
      }
      return {
        sub: 'sub-unlisted',
        email: 'outsider.notinsheet@gmail.com',
        emailVerified: true,
        name: 'Outsider',
      };
    };

    try {
      const autoLoginRes = await request(app).post('/api/v1/auth/google').send({
        idToken: 'google-auto-siti',
        platform: 'android',
        deviceIdentifier: 'android-auto-test',
        deviceName: 'Test Android',
      });
      expect(autoLoginRes.status).toBe(200);
      expect(autoLoginRes.body.data.user.name).toBe('Siti Rahmawati');
      expect(autoLoginRes.body.data.user.role).toBe('field_worker');

      // Ensure GET /api/v1/activities returns Siti's auto-synced sheet activity
      const sitiToken = autoLoginRes.body.data.accessToken;
      const sitiActs = await request(app)
        .get('/api/v1/activities')
        .set('Authorization', `Bearer ${sitiToken}`);
      expect(sitiActs.status).toBe(200);
      expect(
        sitiActs.body.data.some((a: { name: string }) => a.name.startsWith('UBINAN PADI')),
      ).toBe(true);

      // Unlisted email NOT in DB and NOT in Sheet must still receive 403
      const deniedRes = await request(app).post('/api/v1/auth/google').send({
        idToken: 'google-unlisted',
        platform: 'android',
        deviceIdentifier: 'android-denied-test',
        deviceName: 'Test Android',
      });
      expect(deniedRes.status).toBe(403);
      expect(deniedRes.body.error.code).toBe('ACCOUNT_NOT_AUTHORIZED');
    } finally {
      authService.verifyTokenFn = origVerify;
    }

    setHonorariumFetcherForTest(async () => SAMPLE_DASHPROD_CSV);
  });

  it('allows Admin Kabupaten to update monthlyLimit & Spreadsheet URL and reflects updated status', async () => {
    const putRes = await request(app)
      .put('/api/v1/admin/honorarium/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        publishedSheetBaseUrl:
          'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestCustomSheet/pubhtml',
        monthlyLimit: 1000000,
        activeYear: 2026,
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.data.publishedSheetBaseUrl).toBe(
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vTestCustomSheet',
    );
    expect(putRes.body.data.monthlyLimit).toBe(1000000);

    // Sunik (1.912.000) should now show MELEBIHI under limit 1.000.000
    const sunikRes = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: 'JANUARI 2026' })
      .set('Authorization', `Bearer ${workerSunikToken}`);

    expect(sunikRes.status).toBe(200);
    expect(sunikRes.body.data.monthlyLimit).toBe(1000000);
    expect(sunikRes.body.data.record.status).toBe('MELEBIHI');
    expect(sunikRes.body.data.record.excessAmount).toBe(912000);
  });

  it('filters mobile activities to current month, locks current honorarium until previous-month photo uploaded, and allows Admin monthly/activity ZIP download', async () => {
    const curYm = getCurrentWitaYearMonth();
    const prevYm = getPreviousYearMonth(curYm.year, curYm.month);
    const curMonthKey = formatMonthKey(curYm.year, curYm.month);
    const prevMonthKey = formatMonthKey(prevYm.year, prevYm.month);
    const curRange = getMonthDateRange(curYm.year, curYm.month);
    const prevRange = getMonthDateRange(prevYm.year, prevYm.month);

    setHonorariumFetcherForTest(async (monthKey) =>
      monthKey === prevMonthKey ? '' : SAMPLE_DASHPROD_CSV,
    );

    const adminRow = await prisma.user.findUniqueOrThrow({
      where: { googleEmail: 'admin.honor@bps7208.go.id' },
    });
    const suebRow = await prisma.user.findUniqueOrThrow({
      where: { googleEmail: 'sueb.7208@gmail.com' },
    });

    const curActivity = await prisma.activity.create({
      data: {
        activityCode: `CUR-${curYm.year}${String(curYm.month).padStart(2, '0')}`,
        name: 'Kegiatan Bulan Berjalan',
        startDate: curRange.startDate,
        endDate: curRange.endDate,
        satkerCode: '7208',
        status: 'active',
        createdBy: adminRow.id,
      },
    });
    const prevActivity = await prisma.activity.create({
      data: {
        activityCode: `PREV-${prevYm.year}${String(prevYm.month).padStart(2, '0')}`,
        name: 'Kegiatan Bulan Lalu',
        startDate: prevRange.startDate,
        endDate: prevRange.endDate,
        satkerCode: '7208',
        status: 'active',
        createdBy: adminRow.id,
      },
    });

    await prisma.activityAssignment.createMany({
      data: [
        { activityId: curActivity.id, userId: suebRow.id, assignedBy: adminRow.id },
        { activityId: prevActivity.id, userId: suebRow.id, assignedBy: adminRow.id },
      ],
    });

    // 1. Mobile GET /activities must only list current-month activities (not prevActivity)
    const workerActsRes = await request(app)
      .get('/api/v1/activities')
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(workerActsRes.status).toBe(200);
    const actIds = (workerActsRes.body.data as Array<{ id: string }>).map((a) => a.id);
    expect(actIds).toContain(curActivity.id);
    expect(actIds).not.toContain(prevActivity.id);

    // 2. Compliance endpoint reports 1 missing previous-month activity & honorariumLocked=true
    const compBefore = await request(app)
      .get('/api/v1/activities/compliance')
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(compBefore.status).toBe(200);
    expect(compBefore.body.data.honorariumLocked).toBe(true);
    expect(compBefore.body.data.missingPreviousCount).toBe(1);
    expect(compBefore.body.data.missingPreviousActivities[0].id).toBe(prevActivity.id);

    // 3. Current-month honorarium is locked, while past month remains viewable
    const lockedRes = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: curMonthKey })
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(lockedRes.status).toBe(200);
    expect(lockedRes.body.data.locked).toBe(true);
    expect(lockedRes.body.data.record).toBeNull();
    expect(lockedRes.body.data.missingPreviousActivities).toHaveLength(1);

    const pastRes = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: 'JANUARI 2026' })
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(pastRes.status).toBe(200);
    expect(pastRes.body.data.locked).toBe(false);
    expect(pastRes.body.data.record.nama).toBe('Sueb');

    // 4. Upload a photo for prevActivity -> current-month honorarium unlocks automatically
    const wmKey = `watermarked/7208/${prevActivity.id}/p1.jpg`;
    await putObjectBuffer(wmKey, Buffer.from([0xff, 0xd8, 0xff, 0xd9]), 'image/jpeg');
    await prisma.photo.create({
      data: {
        id: '77777777-7777-4777-8777-777777777701',
        userId: suebRow.id,
        activityId: prevActivity.id,
        originalKey: `originals/7208/${prevActivity.id}/p1.jpg`,
        watermarkedKey: wmKey,
        latitude: -0.82,
        longitude: 120.17,
        gpsAccuracy: 8.5,
        capturedAt: prevRange.startDate,
        deviceTimezone: 'Asia/Makassar',
        deviceIdentifier: 'android-test',
        fileHash: 'b'.repeat(64),
        fileSize: 1024,
        mimeType: 'image/jpeg',
        uploadStatus: 'uploaded',
        verificationStatus: 'pending',
        metadata: {},
      },
    });

    const unlockedRes = await request(app)
      .get('/api/v1/honorarium/me')
      .query({ month: curMonthKey })
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(unlockedRes.status).toBe(200);
    expect(unlockedRes.body.data.locked).toBe(false);
    expect(unlockedRes.body.data.record.nama).toBe('Sueb');

    // 5. Admin-only ZIP download by month or activityId
    const workerZip = await request(app)
      .get('/api/v1/admin/reports')
      .query({ format: 'zip', month: `${curYm.year}-${String(curYm.month).padStart(2, '0')}` })
      .set('Authorization', `Bearer ${workerSuebToken}`);
    expect(workerZip.status).toBe(403);

    const adminMonthZip = await request(app)
      .get('/api/v1/admin/reports')
      .query({ format: 'zip', month: `${prevYm.year}-${String(prevYm.month).padStart(2, '0')}` })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminMonthZip.status).toBe(200);
    expect(adminMonthZip.headers['content-type']).toContain('application/zip');

    const adminActivityZip = await request(app)
      .get('/api/v1/admin/reports')
      .query({ format: 'zip', activityId: prevActivity.id })
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(adminActivityZip.status).toBe(200);
    expect(adminActivityZip.headers['content-disposition']).toContain(prevActivity.activityCode);
    expect((adminActivityZip.body as Buffer).toString('latin1')).toContain(
      `${prevActivity.activityCode}/Sueb_Lapro_Kegiatan_Bulan_Lalu_1.jpg`,
    );
  });
});
