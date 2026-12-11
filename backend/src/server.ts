import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { closeRedisConnection } from './config/redis';
import { closeThumbnailWorker, initThumbnailWorker } from './workers/thumbnailWorker';

async function bootstrap() {
  initThumbnailWorker();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`LAPRO Backend API listening on ${env.APP_URL} (${env.NODE_ENV})`);
  });

  const shutdown = async () => {
    console.log('Shutting down LAPRO backend...');
    server.close();
    await closeThumbnailWorker();
    await closeRedisConnection();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrap();
