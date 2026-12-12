import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/password';
import {
  getAllowedMonthsForWorker,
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
    });
    expect(adminRes.body.data.items).toHaveLength(3);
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
});
