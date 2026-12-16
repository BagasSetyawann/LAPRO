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

describe('Photo Upload Resilience (S3 Retry, 503 Propagation & Resume Flags)', () => {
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
        name: 'Petugas Uji Ketahanan',
        role: 'field_worker',
        mitraId: '7208-RES-01',
        satkerCode: '7208',
        isActive: true,
      },
    });

    const activity = await prisma.activity.create({
      data: {
        satkerCode: '7208',
        activityCode: '7208-RESILIENCE-01',
        name: 'Uji Ketahanan Upload',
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

  it('returns originalUploaded/watermarkedUploaded accurately on initiateUpload and retries', async () => {
    const imgOriginal = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 20, g: 100, b: 200 } },
    })
      .jpeg()
      .toBuffer();
    const imgWatermarked = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 200, g: 100, b: 20 } },
    })
      .jpeg()
      .toBuffer();

    const photoId = crypto.randomUUID();
    const fileHash = crypto.createHash('sha256').update(imgOriginal).digest('hex');

    const payload = {
      id: photoId,
      activityId,
      latitude: -0.81,
      longitude: 120.18,
      gpsAccuracy: 8.5,
      capturedAt: '2026-12-16T02:00:00.000Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash,
      fileSize: imgOriginal.length,
      mimeType: 'image/jpeg',
      metadata: { isMockLocation: false },
    };

    // First initiate: not existing yet -> both flags false
    const init1 = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send(payload);

    expect(init1.status).toBe(200);
    expect(init1.body.data.originalUploaded).toBe(false);
    expect(init1.body.data.watermarkedUploaded).toBe(false);

    // Upload only original file
    const origUrl = new URL(init1.body.data.originalUploadUrl);
    await request(app)
      .put(`${origUrl.pathname}${origUrl.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(imgOriginal)
      .expect(200);

    // Second initiate (retry): originalUploaded true, watermarkedUploaded false
    const init2 = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send(payload);

    expect(init2.status).toBe(200);
    expect(init2.body.data.originalUploaded).toBe(true);
    expect(init2.body.data.watermarkedUploaded).toBe(false);

    // Complete fails with 400 and exposes originalExists/watermarkedExists details
    const failComplete = await request(app)
      .post(`/api/v1/photos/${photoId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({});

    expect(failComplete.status).toBe(400);
    expect(failComplete.body.error.code).toBe('OBJECTS_NOT_FOUND');
    expect(failComplete.body.error.details).toEqual({
      originalExists: true,
      watermarkedExists: false,
    });

    // Upload watermarked file, then retry initiate -> both flags true
    const wmUrl = new URL(init2.body.data.watermarkedUploadUrl);
    await request(app)
      .put(`${wmUrl.pathname}${wmUrl.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(imgWatermarked)
      .expect(200);

    const init3 = await request(app)
      .post('/api/v1/photos/initiate')
      .set('Authorization', `Bearer ${workerToken}`)
      .send(payload);

    expect(init3.status).toBe(200);
    expect(init3.body.data.originalUploaded).toBe(true);
    expect(init3.body.data.watermarkedUploaded).toBe(true);

    // Complete now succeeds 200
    const okComplete = await request(app)
      .post(`/api/v1/photos/${photoId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({});

    expect(okComplete.status).toBe(200);
    expect(okComplete.body.data.status).toBe('uploaded');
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
