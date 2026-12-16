import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AppError } from '../utils/response';
import { env } from './env';

const PRESIGN_MAX_TTL_SECONDS = 900; // Maksimal 15 menit sesuai Constitution

function createS3Client(): S3Client | null {
  if (env.STORAGE_DRIVER !== 's3') return null;
  return new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_FORCE_PATH_STYLE),
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    },
  });
}

const s3Client = createS3Client();

function resolveLocalPrivatePath(key: string): string {
  const baseDir = path.resolve(process.cwd(), env.STORAGE_LOCAL_DIR);
  const safeKey = key.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, safeKey);
  if (!resolved.startsWith(baseDir)) {
    throw new Error('Invalid storage object key path traversal blocked');
  }
  return resolved;
}

export function signLocalPresignedUrl(
  op: 'put' | 'get',
  key: string,
  expiresInSeconds = PRESIGN_MAX_TTL_SECONDS,
  contentType = 'image/jpeg',
): string {
  const ttl = Math.min(Math.max(1, expiresInSeconds), PRESIGN_MAX_TTL_SECONDS);
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const payload = `${op}:${key}:${exp}:${contentType}`;
  const sig = crypto
    .createHmac('sha256', env.STORAGE_PRESIGN_SECRET)
    .update(payload)
    .digest('hex');
  const params = new URLSearchParams({
    op,
    key,
    exp: String(exp),
    ct: contentType,
    sig,
  });
  return `${env.APP_URL}/api/v1/storage/presigned?${params.toString()}`;
}

export function verifyLocalPresignedSignature(
  op: 'put' | 'get',
  key: string,
  exp: number,
  ct: string,
  sig: string,
): boolean {
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expectedPayload = `${op}:${key}:${exp}:${ct}`;
  const expectedSig = crypto
    .createHmac('sha256', env.STORAGE_PRESIGN_SECRET)
    .update(expectedPayload)
    .digest('hex');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function getPresignedPutUrl(
  key: string,
  contentType = 'image/jpeg',
  expiresInSeconds = PRESIGN_MAX_TTL_SECONDS,
): Promise<string> {
  const ttl = Math.min(Math.max(1, expiresInSeconds), PRESIGN_MAX_TTL_SECONDS);
  if (env.STORAGE_DRIVER === 's3' && s3Client) {
    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(s3Client, command, { expiresIn: ttl });
  }
  return signLocalPresignedUrl('put', key, ttl, contentType);
}

export async function getPresignedGetUrl(
  key: string,
  expiresInSeconds = PRESIGN_MAX_TTL_SECONDS,
): Promise<string> {
  const ttl = Math.min(Math.max(1, expiresInSeconds), PRESIGN_MAX_TTL_SECONDS);
  if (env.STORAGE_DRIVER === 's3' && s3Client) {
    const command = new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
    });
    return getSignedUrl(s3Client, command, { expiresIn: ttl });
  }
  return signLocalPresignedUrl('get', key, ttl, 'application/octet-stream');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNotFoundS3Error(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    record.name === 'NotFound' ||
    record.name === 'NoSuchKey' ||
    record.Code === 'NotFound' ||
    record.Code === 'NoSuchKey' ||
    record.$metadata?.httpStatusCode === 404
  );
}

export async function headObject(
  key: string,
  options?: { transientRetries?: number; retryDelayMs?: number },
): Promise<{ exists: boolean; size?: number }> {
  if (env.STORAGE_DRIVER === 's3' && s3Client) {
    const maxAttempts = 1 + (options?.transientRetries ?? 2);
    const retryDelayMs = options?.retryDelayMs ?? 300;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const res = await s3Client.send(
          new HeadObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: key,
          }),
        );
        return { exists: true, size: res.ContentLength };
      } catch (err) {
        if (isNotFoundS3Error(err)) {
          return { exists: false };
        }
        if (attempt < maxAttempts - 1) {
          await sleep(retryDelayMs * (attempt + 1));
          continue;
        }
        const record = err as { name?: string; message?: string; $metadata?: { httpStatusCode?: number } };
        console.error('[S3 headObject error]', {
          key,
          name: record?.name,
          statusCode: record?.$metadata?.httpStatusCode,
          message: record?.message,
        });
        throw new AppError(
          503,
          'STORAGE_UNAVAILABLE',
          'Object storage sedang sibuk atau tidak dapat diakses, silakan coba lagi',
        );
      }
    }
  }

  try {
    const filePath = resolveLocalPrivatePath(key);
    const stat = await fs.stat(filePath);
    return { exists: stat.isFile(), size: stat.size };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return { exists: false };
    }
    console.error('[Local headObject error]', { key, err });
    throw new AppError(
      503,
      'STORAGE_UNAVAILABLE',
      'Object storage sedang sibuk atau tidak dapat diakses, silakan coba lagi',
    );
  }
}

export async function headObjectWithConsistencyRetry(
  key: string,
  attempts = 3,
  baseDelayMs = 400,
): Promise<{ exists: boolean; size?: number }> {
  if (env.STORAGE_DRIVER !== 's3') {
    return headObject(key);
  }
  for (let i = 0; i < attempts; i++) {
    const res = await headObject(key);
    if (res.exists) return res;
    if (i < attempts - 1) {
      await sleep(baseDelayMs * (i + 1));
    }
  }
  return { exists: false };
}

export async function putObjectBuffer(
  key: string,
  body: Buffer,
  contentType = 'image/jpeg',
): Promise<void> {
  if (env.STORAGE_DRIVER === 's3' && s3Client) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return;
  }

  const filePath = resolveLocalPrivatePath(key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, body);
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  if (env.STORAGE_DRIVER === 's3' && s3Client) {
    const res = await s3Client.send(
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      }),
    );
    const stream = res.Body;
    if (!stream) {
      throw new Error(`Empty object body for key: ${key}`);
    }
    const bytes = await stream.transformToByteArray();
    return Buffer.from(bytes);
  }

  const filePath = resolveLocalPrivatePath(key);
  return fs.readFile(filePath);
}

export function getLocalObjectFilePath(key: string): string {
  return resolveLocalPrivatePath(key);
}
