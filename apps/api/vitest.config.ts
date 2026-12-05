import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://codexus:codexus@localhost:5432/codexus_erp_test',
      JWT_SECRET: 'test-secret',
      NODE_ENV: 'test',
    },
  },
});
