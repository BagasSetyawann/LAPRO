import { env } from '../src/config/env';
import crypto from 'crypto';
import sharp from 'sharp';
import { PrismaClient, VerificationStatus } from '@prisma/client';
import { putObjectBuffer } from '../src/config/s3';
import { hashPassword } from '../src/utils/password';

const prisma = new PrismaClient();

async function renderSamplePhotoPair(params: {
  title: string;
  activityName: string;
  workerName: string;
  capturedAtIso: string;
  lat: number;
  lng: number;
  accuracy: number;
  bgHex: string;
}) {
  const originalSvg = `<svg width="960" height="640" xmlns="http://www.w3.org/2000/svg">
    <rect width="960" height="640" fill="${params.bgHex}"/>
    <rect x="48" y="48" width="864" height="544" fill="#1b2a22" stroke="#9eb8a6" stroke-width="3"/>
    <circle cx="480" cy="280" r="110" fill="#2d6a4f" opacity="0.85"/>
    <rect x="160" y="340" width="640" height="160" fill="#0d3b66" opacity="0.45"/>
    <text x="80" y="130" font-family="Arial, sans-serif" font-size="34" font-weight="bold" fill="#f6f7f5">${params.title}</text>
    <text x="80" y="180" font-family="Arial, sans-serif" font-size="22" fill="#d8e2dc">BPS Kabupaten Parigi Moutong (Satker 7208)</text>
    <text x="80" y="440" font-family="monospace" font-size="18" fill="#eceee9">${params.activityName}</text>
  </svg>`;

  const originalBuf = await sharp(Buffer.from(originalSvg)).jpeg({ quality: 88 }).toBuffer();
  const fileHash = crypto.createHash('sha256').update(originalBuf).digest('hex');

  const watermarkOverlaySvg = `<svg width="960" height="640" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="470" width="960" height="170" fill="rgba(16, 22, 19, 0.82)"/>
    <rect x="24" y="486" width="6" height="136" fill="#0066a1"/>
    <text x="44" y="510" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#ffffff">LAPRO | BPS — DOKUMENTASI KEGIATAN</text>
    <text x="44" y="538" font-family="monospace" font-size="15" fill="#e5ece8">Kegiatan : ${params.activityName}</text>
    <text x="44" y="562" font-family="monospace" font-size="15" fill="#e5ece8">Petugas  : ${params.workerName}</text>
    <text x="44" y="586" font-family="monospace" font-size="15" fill="#e5ece8">Waktu    : ${params.capturedAtIso} (Asia/Makassar)</text>
    <text x="44" y="610" font-family="monospace" font-size="15" fill="#e5ece8">GPS      : ${params.lat.toFixed(6)}, ${params.lng.toFixed(6)} (±${params.accuracy.toFixed(1)} m)</text>
  </svg>`;

  const watermarkedBuf = await sharp(originalBuf)
    .composite([{ input: Buffer.from(watermarkOverlaySvg), top: 0, left: 0 }])
    .jpeg({ quality: 88 })
    .toBuffer();

  const thumbBuf = await sharp(watermarkedBuf).resize({ width: 400 }).jpeg({ quality: 80 }).toBuffer();

  return { originalBuf, watermarkedBuf, thumbBuf, fileHash };
}

async function main() {
  console.log(
    'SEED TARGET:',
    new URL(env.DATABASE_URL).host,
    env.STORAGE_DRIVER,
    env.STORAGE_DRIVER === 's3' ? new URL(env.S3_ENDPOINT).host : 'local-fs',
  );
  const satkerCode = env.DEFAULT_SATKER_CODE;
  const adminEmail = env.ADMIN_INITIAL_EMAIL.toLowerCase();

  const defaultPassHash = await hashPassword('lapro7208');

  const existingAdmin = await prisma.user.findUnique({ where: { googleEmail: adminEmail } });
  const admin = await prisma.user.upsert({
    where: { googleEmail: adminEmail },
    update: {
      name: 'Admin BPS Parigi Moutong',
      role: 'admin_kabupaten',
      satkerCode,
      isActive: true,
      ...(existingAdmin?.username ? {} : { username: 'admin7208' }),
      ...(existingAdmin?.passwordHash ? {} : { passwordHash: defaultPassHash }),
    },
    create: {
      googleEmail: adminEmail,
      username: 'admin7208',
      passwordHash: defaultPassHash,
      name: 'Admin BPS Parigi Moutong',
      role: 'admin_kabupaten',
      satkerCode,
      isActive: true,
    },
  });

  const existingW1 = await prisma.user.findUnique({ where: { googleEmail: 'mitra1.7208@gmail.com' } });
  const worker1 = await prisma.user.upsert({
    where: { googleEmail: 'mitra1.7208@gmail.com' },
    update: {
      name: 'Andi Pratama (Mitra)',
      role: 'field_worker',
      mitraId: '7208-M001',
      satkerCode,
      isActive: true,
      ...(existingW1?.username ? {} : { username: 'mitra1' }),
      ...(existingW1?.passwordHash ? {} : { passwordHash: defaultPassHash }),
    },
    create: {
      googleEmail: 'mitra1.7208@gmail.com',
      username: 'mitra1',
      passwordHash: defaultPassHash,
      name: 'Andi Pratama (Mitra)',
      role: 'field_worker',
      mitraId: '7208-M001',
      satkerCode,
      isActive: true,
    },
  });

  const existingW2 = await prisma.user.findUnique({ where: { googleEmail: 'mitra2.7208@gmail.com' } });
  const worker2 = await prisma.user.upsert({
    where: { googleEmail: 'mitra2.7208@gmail.com' },
    update: {
      name: 'Siti Rahma (Mitra)',
      role: 'field_worker',
      mitraId: '7208-M002',
      satkerCode,
      isActive: true,
      ...(existingW2?.username ? {} : { username: 'mitra2' }),
      ...(existingW2?.passwordHash ? {} : { passwordHash: defaultPassHash }),
    },
    create: {
      googleEmail: 'mitra2.7208@gmail.com',
      username: 'mitra2',
      passwordHash: defaultPassHash,
      name: 'Siti Rahma (Mitra)',
      role: 'field_worker',
      mitraId: '7208-M002',
      satkerCode,
      isActive: true,
    },
  });

  const actUbinan = await prisma.activity.upsert({
    where: { activityCode: 'UBINAN-2026-Q4' },
    update: { status: 'active' },
    create: {
      activityCode: 'UBINAN-2026-Q4',
      name: 'Survei Ubinan Padi Triwulan IV 2026',
      description: 'Pengumpulan dokumentasi plot ubinan padi sawah di Kecamatan Parigi Selatan dan Sausu.',
      startDate: new Date('2026-12-01'),
      endDate: new Date('2026-12-31'),
      satkerCode,
      status: 'active',
      createdBy: admin.id,
    },
  });

  const actKsa = await prisma.activity.upsert({
    where: { activityCode: 'KSA-PADI-2026-12' },
    update: { status: 'active' },
    create: {
      activityCode: 'KSA-PADI-2026-12',
      name: 'Kerangka Sampel Area (KSA) Padi Desember 2026',
      description: 'Observasi fase tumbuh tanaman padi pada segmen KSA Kecamatan Torue dan Ampibabo.',
      startDate: new Date('2026-12-05'),
      endDate: new Date('2026-12-28'),
      satkerCode,
      status: 'active',
      createdBy: admin.id,
    },
  });

  for (const [userId, activityId] of [
    [worker1.id, actUbinan.id],
    [worker1.id, actKsa.id],
    [worker2.id, actUbinan.id],
    [worker2.id, actKsa.id],
  ]) {
    const exists = await prisma.activityAssignment.findFirst({
      where: { userId, activityId, revokedAt: null },
    });
    if (!exists) {
      await prisma.activityAssignment.create({
        data: { userId, activityId, assignedBy: admin.id },
      });
    }
  }

  const samples: Array<{
    id: string;
    worker: typeof worker1;
    activity: typeof actUbinan;
    title: string;
    lat: number;
    lng: number;
    acc: number;
    capturedAt: string;
    status: VerificationStatus;
    notes: string | null;
    bgHex: string;
  }> = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      worker: worker1,
      activity: actUbinan,
      title: 'Plot Ubinan Blok A — Parigi Selatan',
      lat: -0.82241,
      lng: 120.17532,
      acc: 8.5,
      capturedAt: '2026-12-10T09:15:00+08:00',
      status: 'accepted',
      notes: 'Objek plot 2.5x2.5m dan responden terlihat jelas.',
      bgHex: '#22382c',
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      worker: worker2,
      activity: actUbinan,
      title: 'Pengukuran Gabah Kering Panen — Sausu',
      lat: -0.96215,
      lng: 120.39112,
      acc: 12.2,
      capturedAt: '2026-12-10T11:40:00+08:00',
      status: 'pending',
      notes: null,
      bgHex: '#1d3240',
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      worker: worker1,
      activity: actKsa,
      title: 'Segmen KSA 720804-01 Subsegmen B — Torue',
      lat: -0.91025,
      lng: 120.28945,
      acc: 38.4,
      capturedAt: '2026-12-10T14:22:00+08:00',
      status: 'rejected',
      notes: 'Foto terlalu gelap dan akurasi GPS di atas 30m, harap ulangi di titik terbuka.',
      bgHex: '#352626',
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      worker: worker2,
      activity: actKsa,
      title: 'Segmen KSA Vegetatif Awal — Ampibabo',
      lat: -0.45198,
      lng: 120.05672,
      acc: 6.4,
      capturedAt: '2026-12-11T07:50:00+08:00',
      status: 'pending',
      notes: null,
      bgHex: '#1f3630',
    },
  ];

  for (const s of samples) {
    const originalKey = `originals/${satkerCode}/${s.activity.id}/${s.id}.jpg`;
    const watermarkedKey = `watermarked/${satkerCode}/${s.activity.id}/${s.id}.jpg`;
    const thumbnailKey = `thumbnails/${satkerCode}/${s.activity.id}/${s.id}.jpg`;

    const rendered = await renderSamplePhotoPair({
      title: s.title,
      activityName: s.activity.name,
      workerName: s.worker.name,
      capturedAtIso: s.capturedAt,
      lat: s.lat,
      lng: s.lng,
      accuracy: s.acc,
      bgHex: s.bgHex,
    });

    await Promise.all([
      putObjectBuffer(originalKey, rendered.originalBuf, 'image/jpeg'),
      putObjectBuffer(watermarkedKey, rendered.watermarkedBuf, 'image/jpeg'),
      putObjectBuffer(thumbnailKey, rendered.thumbBuf, 'image/jpeg'),
    ]);

    const existingPhoto = await prisma.photo.findUnique({ where: { id: s.id } });
    if (!existingPhoto) {
      await prisma.photo.create({
        data: {
          id: s.id,
          userId: s.worker.id,
          activityId: s.activity.id,
          originalKey,
          watermarkedKey,
          thumbnailKey,
          latitude: s.lat,
          longitude: s.lng,
          gpsAccuracy: s.acc,
          capturedAt: new Date(s.capturedAt),
          serverReceivedAt: new Date(s.capturedAt),
          deviceTimezone: 'Asia/Makassar',
          deviceIdentifier: `android-${s.worker.mitraId}`,
          fileHash: rendered.fileHash,
          fileSize: rendered.originalBuf.length,
          mimeType: 'image/jpeg',
          uploadStatus: 'uploaded',
          verificationStatus: s.status,
          metadata: {
            isMockLocation: false,
            gpsAccuracyWarning: s.acc > 30,
            deviceModel: 'Android Field Unit',
          },
        },
      });

      if (s.status !== 'pending') {
        await prisma.photoReview.create({
          data: {
            photoId: s.id,
            reviewerId: admin.id,
            status: s.status,
            notes: s.notes,
          },
        });
      }
    }
  }

  console.log(`Seeded LAPRO Satker ${satkerCode} (${env.DEFAULT_SATKER_NAME}) successfully.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
