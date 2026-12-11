import IORedis from 'ioredis';
import { env } from './env';

let redisConnection: IORedis | null = null;

export function getRedisConnection(): IORedis | null {
  if (env.QUEUE_DRIVER !== 'bullmq') return null;
  if (!redisConnection) {
    redisConnection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
  }
  return redisConnection;
}

export async function closeRedisConnection(): Promise<void> {
  if (redisConnection) {
    await redisConnection.quit();
    redisConnection = null;
  }
}
