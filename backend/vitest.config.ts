import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://postgres:bagaz6645@127.0.0.1:5432/lapro_test?schema=public',
      STORAGE_DRIVER: 'local',
      STORAGE_LOCAL_DIR: './storage/test-private',
      QUEUE_DRIVER: 'local',
    },
    testTimeout: 30000,
    fileParallelism: false,
  },
});
