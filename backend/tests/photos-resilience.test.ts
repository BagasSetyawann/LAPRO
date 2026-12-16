import crypto from 'crypto';
import request from 'supertest';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import * as s3Config from '../src/config/s3';
import { authService } from '../src/modules/auth/auth.service';
import { AppError } from '../src/utils/response';

const app = createApp();

let workerToken = '';
let activityId = '';

describe('Photo Upload Resilience (Server Watermark Recovery, S3 Retry & 503 Propagation)', () => {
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

    const worker = await prisma.user.create({
      data: {
        googleEmail: 'resilience.worker@7208.local',
        name: 'Hasrudin',
        role: 'field_worker',
        mitraId: '7208-RES-01',
        satkerCode: '7208',
        isActive: true,
      },
    });

    const activity = await prisma.activity.create({
      data: {
        satkerCode: '7208',
        activityCode: '7208-202612-UPDATING-UBINAN-PALAWIJA-SR-I-2027',
        name: 'UPDATING UBINAN PALAWIJA SR I 2027 (DESEMBER 2026)',
        startDate: new Date('2026-12-01'),
        endDate: new Date('2026-12-31'),
        status: 'active',
        createdBy: worker.id,
      },
    });
    activityId = activity.id;

    await prisma.activityAssignment.create({
      data: {
        activityId: activity.id,
        userId: worker.id,
        assignedBy: worker.id,
      },
    });

    authService.verifyTokenFn = async () => ({
      sub: 'sub-resilience-worker',
      email: worker.googleEmail,
      emailVerified: true,
    });
    const login = await authService.loginWithGoogle({
      idToken: 'resilience-token',
      platform: 'android',
      deviceIdentifier: 'test-device',
      deviceName: 'Test Android',
    });
    workerToken = login.accessToken;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await prisma.$disconnect();
  });

  it('auto-completes with server-generated JPEG watermark on retry when only original was uploaded (old APK recovery)', async () => {
    const imgOriginal = await sharp({
      create: { width: 640, height: 480, channels: 3, background: { r: 20, g: 100, b: 200 } },
    })
      .jpeg()
      .toBuffer();

    const photoId = crypto.randomUUID();
    const fileHash = crypto.createHash('sha256').update(imgOriginal).digest('hex');

    const payload = {
      id: photoId,
      activityId,
      latitude: 0.02506,
      longitude: 120.07984,
      gpsAccuracy: 12.4,
      capturedAt: '2026-12-16T03:03:00.000Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash,
      fileSize: imgOriginal.length,
      mimeType: 'image/jpeg',
      metadata: { isMockLocation: false },
    };

    // 1. First initiate -> status initiated
    const init1 = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send(payload);

    expect(init1.status).toBe(200);
    expect(init1.body.data.status).toBe('initiated');
    expect(init1.body.data.originalUploaded).toBe(false);
    expect(init1.body.data.watermarkedUploaded).toBe(false);

    // Before any file is uploaded, /complete returns 400 OBJECTS_NOT_FOUND
    const failBeforeUpload = await request(app)
      .post(`/api/v1/photos/${photoId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({});

    expect(failBeforeUpload.status).toBe(400);
    expect(failBeforeUpload.body.error.code).toBe('OBJECTS_NOT_FOUND');
    expect(failBeforeUpload.body.error.details).toEqual({
      originalExists: false,
      watermarkedExists: false,
    });

    // 2. Mobile uploads ONLY original file (simulating 2.5 MB PNG watermark timing out in rural 4G)
    const origUrl = new URL(init1.body.data.originalUploadUrl);
    await request(app)
      .put(`${origUrl.pathname}${origUrl.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(imgOriginal)
      .expect(200);

    // 3. Mobile retries /photos/initiate -> server verifies original SHA-256, generates watermark JPEG, marks uploaded!
    const initRetry = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send(payload);

    expect(initRetry.status).toBe(200);
    expect(initRetry.body.data.status).toBe('already_uploaded');
    expect(initRetry.body.data.photo.uploadStatus).toBe('uploaded');

    const wmHead = await s3Config.headObject(init1.body.data.watermarkedKey);
    expect(wmHead.exists).toBe(true);
    expect(wmHead.size).toBeGreaterThan(1000);
  });

  it('auto-generates server watermark in /complete if original is valid and watermarked object is missing', async () => {
    const imgOriginal = await sharp({
      create: { width: 480, height: 360, channels: 3, background: { r: 60, g: 140, b: 90 } },
    })
      .jpeg()
      .toBuffer();

    const photoId = crypto.randomUUID();
    const fileHash = crypto.createHash('sha256').update(imgOriginal).digest('hex');

    const initRes = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        id: photoId,
        activityId,
        latitude: 0.02491,
        longitude: 120.08028,
        gpsAccuracy: 6.2,
        capturedAt: '2026-12-16T03:04:00.000Z',
        deviceTimezone: 'WITA',
        deviceIdentifier: 'android-test',
        fileHash,
        fileSize: imgOriginal.length,
        mimeType: 'image/jpeg',
        metadata: {},
      });

    expect(initRes.status).toBe(200);

    const origUrl = new URL(initRes.body.data.originalUploadUrl);
    await request(app)
      .put(`${origUrl.pathname}${origUrl.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(imgOriginal)
      .expect(200);

    const completeRes = await request(app)
      .post(`/api/v1/photos/${photoId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({});

    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('uploaded');
  });

  it('returns 503 STORAGE_UNAVAILABLE instead of 400 when headObject fails with non-404 error', async () => {
    const photoId = crypto.randomUUID();
    const fakeHash = 'b'.repeat(64);

    const initRes = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        id: photoId,
        activityId,
        latitude: -0.81,
        longitude: 120.18,
        gpsAccuracy: 10,
        capturedAt: '2026-12-16T02:05:00.000Z',
        deviceTimezone: 'WITA',
        deviceIdentifier: 'android-test',
        fileHash: fakeHash,
        fileSize: 1234,
        mimeType: 'image/jpeg',
        metadata: {},
      });

    expect(initRes.status).toBe(200);

    const spy = vi
      .spyOn(s3Config, 'headObjectWithConsistencyRetry')
      .mockRejectedValueOnce(
        new AppError(
          503,
          'STORAGE_UNAVAILABLE',
          'Object storage sedang sibuk atau tidak dapat diakses, silakan coba lagi',
        ),
      );

    const res = await request(app)
      .post(`/api/v1/photos/${photoId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({});

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('STORAGE_UNAVAILABLE');
    spy.mockRestore();
  });
});
