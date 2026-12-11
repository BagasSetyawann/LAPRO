import crypto from 'crypto';
import request from 'supertest';
import sharp from 'sharp';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { authService } from '../src/modules/auth/auth.service';

const app = createApp();

let adminToken7208 = '';
let workerToken7208 = '';
let adminToken7201 = '';
let worker1Id = '';
let worker7201Id = '';
let activityId7208 = '';
let uploadedPhotoId = '';

describe('LAPRO Backend Constitution & Functional API Integration Tests', () => {
  beforeAll(async () => {
    await prisma.mobileAuthAttempt.deleteMany();
    await prisma.photoReview.deleteMany();
    await prisma.photo.deleteMany();
    await prisma.activityAssignment.deleteMany();
    await prisma.syncBatch.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.deviceSession.deleteMany();
    await prisma.activity.deleteMany();
    await prisma.user.deleteMany();

    const admin7208 = await prisma.user.create({
      data: {
        googleEmail: 'bagaz6645@gmail.com',
        name: 'Admin 7208',
        role: 'admin_kabupaten',
        satkerCode: '7208',
        isActive: true,
      },
    });

    const worker7208 = await prisma.user.create({
      data: {
        googleEmail: 'mitra1.7208@gmail.com',
        name: 'Mitra 7208',
        role: 'field_worker',
        mitraId: '7208-M001',
        satkerCode: '7208',
        isActive: true,
      },
    });
    worker1Id = worker7208.id;

    await prisma.user.create({
      data: {
        googleEmail: 'inactive.7208@gmail.com',
        name: 'Nonaktif User',
        role: 'field_worker',
        satkerCode: '7208',
        isActive: false,
      },
    });

    await prisma.user.create({
      data: {
        googleEmail: 'admin.7201@gmail.com',
        name: 'Admin 7201',
        role: 'admin_kabupaten',
        satkerCode: '7201',
        isActive: true,
      },
    });

    const worker7201 = await prisma.user.create({
      data: {
        googleEmail: 'mitra.7201@gmail.com',
        name: 'Mitra 7201',
        role: 'field_worker',
        satkerCode: '7201',
        isActive: true,
      },
    });
    worker7201Id = worker7201.id;

    // Stub Google token verification deterministically for tests
    authService.verifyTokenFn = async (token: string) => {
      if (token === 'google-token-admin-7208') {
        return {
          sub: 'sub-admin-7208',
          email: admin7208.googleEmail,
          emailVerified: true,
        };
      }
      if (token === 'google-token-worker-7208') {
        return {
          sub: 'sub-worker-7208',
          email: worker7208.googleEmail,
          emailVerified: true,
        };
      }
      if (token === 'google-token-inactive') {
        return {
          sub: 'sub-inactive',
          email: 'inactive.7208@gmail.com',
          emailVerified: true,
        };
      }
      if (token === 'google-token-unregistered') {
        return {
          sub: 'sub-stranger',
          email: 'stranger@gmail.com',
          emailVerified: true,
        };
      }
      if (token === 'google-token-admin-7201') {
        return {
          sub: 'sub-admin-7201',
          email: 'admin.7201@gmail.com',
          emailVerified: true,
        };
      }
      throw new Error('Invalid token');
    };
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('blocks unregistered or inactive users with 403 and ignores client role claim', async () => {
    const unregRes = await request(app).post('/api/v1/auth/google').send({
      idToken: 'google-token-unregistered',
      platform: 'web',
      deviceIdentifier: 'test-web-1',
      deviceName: 'Vitest',
      role: 'admin_kabupaten', // must NOT elevate privileges
    });
    expect(unregRes.status).toBe(403);
    expect(unregRes.body.success).toBe(false);

    const inactiveRes = await request(app).post('/api/v1/auth/google').send({
      idToken: 'google-token-inactive',
      platform: 'android',
      deviceIdentifier: 'test-android-1',
      deviceName: 'Pixel Test',
    });
    expect(inactiveRes.status).toBe(403);

    // Worker tries passing role: 'admin_kabupaten' -> DB role ('field_worker') must win
    const workerRes = await request(app).post('/api/v1/auth/google').send({
      idToken: 'google-token-worker-7208',
      platform: 'android',
      deviceIdentifier: 'test-android-2',
      deviceName: 'Pixel Test',
      role: 'admin_kabupaten',
    });
    expect(workerRes.status).toBe(200);
    expect(workerRes.body.data.user.role).toBe('field_worker');
    workerToken7208 = workerRes.body.data.accessToken;

    const adminRes = await request(app).post('/api/v1/auth/google').send({
      idToken: 'google-token-admin-7208',
      platform: 'web',
      deviceIdentifier: 'test-web-admin',
      deviceName: 'Chrome Test',
    });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.user.role).toBe('admin_kabupaten');
    adminToken7208 = adminRes.body.data.accessToken;

    const admin7201Res = await request(app).post('/api/v1/auth/google').send({
      idToken: 'google-token-admin-7201',
      platform: 'web',
      deviceIdentifier: 'test-web-7201',
      deviceName: 'Chrome Test',
    });
    expect(admin7201Res.status).toBe(200);
    adminToken7201 = admin7201Res.body.data.accessToken;

    // Field worker cannot access admin routes
    const forbiddenRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${workerToken7208}`);
    expect(forbiddenRes.status).toBe(403);
  });

  it('creates activity with endDate >= startDate, prevents duplicates, and enforces Satker isolation', async () => {
    const invalidDateRes = await request(app)
      .post('/api/v1/admin/activities')
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({
        activityCode: 'BAD-DATE',
        name: 'Kegiatan Tanggal Salah',
        startDate: '2026-12-20',
        endDate: '2026-12-10',
        status: 'active',
      });
    expect(invalidDateRes.status).toBe(400);

    const createRes = await request(app)
      .post('/api/v1/admin/activities')
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({
        activityCode: 'TEST-UBINAN-01',
        name: 'Uji Coba Ubinan 7208',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        status: 'active',
      });
    expect(createRes.status).toBe(201);
    activityId7208 = createRes.body.data.id;

    // Assign worker 7208 twice -> idempotent, single active row
    await request(app)
      .post(`/api/v1/admin/activities/${activityId7208}/assignments`)
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({ userIds: [worker1Id] })
      .expect(200);

    const dupAssignRes = await request(app)
      .post(`/api/v1/admin/activities/${activityId7208}/assignments`)
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({ userIds: [worker1Id] });
    expect(dupAssignRes.status).toBe(200);
    expect(dupAssignRes.body.data.assignedWorkers).toHaveLength(1);

    // Cross-satker assignment or access must be blocked
    const crossAssignRes = await request(app)
      .post(`/api/v1/admin/activities/${activityId7208}/assignments`)
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({ userIds: [worker7201Id] });
    expect(crossAssignRes.status).toBe(403);

    const crossReadRes = await request(app)
      .get(`/api/v1/admin/activities/${activityId7208}`)
      .set('Authorization', `Bearer ${adminToken7201}`);
    expect(crossReadRes.status).toBe(404);
  });

  it('performs 2-phase presigned upload idempotently and verifies SHA-256 hash', async () => {
    const imgOriginal = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 24, g: 80, b: 56 } },
    })
      .jpeg()
      .toBuffer();
    const imgWatermarked = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 16, g: 50, b: 96 } },
    })
      .jpeg()
      .toBuffer();

    const fileHash = crypto.createHash('sha256').update(imgOriginal).digest('hex');
    uploadedPhotoId = crypto.randomUUID();

    const initRes = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken7208}`)
      .send({
        id: uploadedPhotoId,
        activityId: activityId7208,
        latitude: -0.81234,
        longitude: 120.18123,
        gpsAccuracy: 9.2,
        capturedAt: '2026-12-11T01:00:00.000Z',
        deviceTimezone: 'Asia/Makassar',
        deviceIdentifier: 'android-test-1',
        fileHash,
        fileSize: imgOriginal.length,
        mimeType: 'image/jpeg',
        metadata: { isMockLocation: false },
      });

    expect(initRes.status).toBe(200);
    expect(initRes.body.data.status).toBe('initiated');

    const origPutPath = new URL(initRes.body.data.originalUploadUrl);
    const wmPutPath = new URL(initRes.body.data.watermarkedUploadUrl);

    await request(app)
      .put(`${origPutPath.pathname}${origPutPath.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(imgOriginal)
      .expect(200);

    await request(app)
      .put(`${wmPutPath.pathname}${wmPutPath.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(imgWatermarked)
      .expect(200);

    const completeRes = await request(app)
      .post(`/api/v1/photos/${uploadedPhotoId}/complete`)
      .set('Authorization', `Bearer ${workerToken7208}`)
      .send({});
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('uploaded');

    // Retry initiate with same UUID -> idempotent already_uploaded
    const retryRes = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken7208}`)
      .send({
        id: uploadedPhotoId,
        activityId: activityId7208,
        latitude: -0.81234,
        longitude: 120.18123,
        gpsAccuracy: 9.2,
        capturedAt: '2026-12-11T01:00:00.000Z',
        deviceTimezone: 'Asia/Makassar',
        deviceIdentifier: 'android-test-1',
        fileHash,
        fileSize: imgOriginal.length,
        mimeType: 'image/jpeg',
        metadata: {},
      });
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.status).toBe('already_uploaded');

    const countRows = await prisma.photo.count({ where: { id: uploadedPhotoId } });
    expect(countRows).toBe(1);
  });

  it('requires mandatory notes on rejection, logs audits, and exports PDF/Excel/ZIP reports', async () => {
    const rejectNoNotes = await request(app)
      .post(`/api/v1/admin/photos/${uploadedPhotoId}/review`)
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({ status: 'rejected', notes: '' });
    expect(rejectNoNotes.status).toBe(400);

    const acceptRes = await request(app)
      .post(`/api/v1/admin/photos/${uploadedPhotoId}/review`)
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({ status: 'accepted', notes: 'Dokumentasi jelas dan koordinat sesuai.' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.updatedPhoto.verificationStatus).toBe('accepted');

    // Check audit trail exists
    const audits = await prisma.auditLog.count({
      where: { entityType: 'photo', entityId: uploadedPhotoId, action: 'PHOTO_ACCEPTED' },
    });
    expect(audits).toBeGreaterThanOrEqual(1);

    // Check PDF, Excel, ZIP downloads
    const pdfRes = await request(app)
      .get('/api/v1/admin/reports?format=pdf')
      .set('Authorization', `Bearer ${adminToken7208}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');

    const xlsxRes = await request(app)
      .get('/api/v1/admin/reports?format=excel')
      .set('Authorization', `Bearer ${adminToken7208}`);
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml.sheet');

    const zipRes = await request(app)
      .get('/api/v1/admin/reports?format=zip')
      .set('Authorization', `Bearer ${adminToken7208}`);
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');
  });

  it('supports admin setting worker username/password for mobile login and single-use mobile Google bridge', async () => {
    const createUserRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken7208}`)
      .send({
        googleEmail: 'petugas.baru@gmail.com',
        name: 'Petugas Baru',
        username: 'petugas_baru',
        password: 'Password123',
        role: 'field_worker',
        mitraId: '7208-M099',
        isActive: true,
      });
    expect(createUserRes.status).toBe(201);
    expect(createUserRes.body.data.username).toBe('petugas_baru');
    expect(createUserRes.body.data.hasPassword).toBe(true);
    expect(createUserRes.body.data.passwordHash).toBeUndefined();

    const badPassRes = await request(app).post('/api/v1/auth/login').send({
      username: 'petugas_baru',
      password: 'WrongPassword',
      platform: 'android',
      deviceIdentifier: 'android-1',
    });
    expect(badPassRes.status).toBe(401);

    const goodPassRes = await request(app).post('/api/v1/auth/login').send({
      username: 'petugas_baru',
      password: 'Password123',
      platform: 'android',
      deviceIdentifier: 'android-1',
    });
    expect(goodPassRes.status).toBe(200);
    expect(goodPassRes.body.data.user.role).toBe('field_worker');
    expect(goodPassRes.body.data.accessToken).toBeTruthy();

    // Mobile Google bridge: poll pending -> complete -> poll returns tokens once -> second poll returns 410
    const attemptId = 'a'.repeat(40);
    const pendingRes = await request(app).get(`/api/v1/auth/mobile-google/poll?attemptId=${attemptId}`);
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.data.status).toBe('pending');

    const completeRes = await request(app).post('/api/v1/auth/mobile-google/complete').send({
      attemptId,
      idToken: 'google-token-worker-7208',
      deviceName: 'Pixel Bridge',
    });
    expect(completeRes.status).toBe(200);

    const authPollRes = await request(app).get(`/api/v1/auth/mobile-google/poll?attemptId=${attemptId}`);
    expect(authPollRes.status).toBe(200);
    expect(authPollRes.body.data.status).toBe('authenticated');
    expect(authPollRes.body.data.accessToken).toBeTruthy();

    const replayPollRes = await request(app).get(`/api/v1/auth/mobile-google/poll?attemptId=${attemptId}`);
    expect(replayPollRes.status).toBe(410);
  });
});
