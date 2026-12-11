import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

if (process.env.ENV_FILE) {
  dotenv.config({ path: path.resolve(process.env.ENV_FILE), override: true });
} else if (process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  FRONTEND_URL: z.string().default('https://lapro-iota.vercel.app'),
  DATABASE_URL: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(30),
  STORAGE_DRIVER: z.enum(['local', 's3']).optional(),
  STORAGE_PRESIGN_SECRET: z.string().min(16),
  STORAGE_LOCAL_DIR: z.string().default('./storage/private'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().default('lapro-photos'),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  AWS_ENDPOINT_URL_S3: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),
  QUEUE_DRIVER: z.enum(['local', 'bullmq']).default('local'),
  REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
  DEFAULT_SATKER_CODE: z.string().default('7208'),
  DEFAULT_SATKER_NAME: z.string().default('BPS Kabupaten Parigi Moutong'),
  ADMIN_INITIAL_EMAIL: z.string().email().default('bagaz6645@gmail.com'),
});

const parsed = rawEnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

export const env = {
  ...raw,
  STORAGE_DRIVER:
    raw.STORAGE_DRIVER ??
    (raw.AWS_ENDPOINT_URL_S3 || raw.AWS_ACCESS_KEY_ID ? 's3' : 'local'),
  S3_ENDPOINT:
    (raw.S3_ENDPOINT && raw.S3_ENDPOINT !== 'http://127.0.0.1:9000' ? raw.S3_ENDPOINT : undefined) ||
    raw.AWS_ENDPOINT_URL_S3 ||
    raw.S3_ENDPOINT ||
    'http://127.0.0.1:9000',
  S3_REGION: raw.AWS_REGION || raw.S3_REGION || 'ap-southeast-1',
  S3_ACCESS_KEY: raw.AWS_ACCESS_KEY_ID || raw.S3_ACCESS_KEY || 'lapro_minio',
  S3_SECRET_KEY: raw.AWS_SECRET_ACCESS_KEY || raw.S3_SECRET_KEY || 'lapro_minio_secret_123',
};
