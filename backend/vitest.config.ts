import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15_000,
    hookTimeout: 30_000,
    // Every integration file uses its own database, Redis key prefix and ports, so files run in parallel.
    fileParallelism: true,
    maxWorkers: 4,
  },
});
