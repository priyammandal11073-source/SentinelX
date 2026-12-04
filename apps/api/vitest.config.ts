import { defineConfig } from 'vitest/config';
import fs from 'fs';
import path from 'path';

// Route MongoMemoryServer temp directory to drive E (ample free space) to avoid disk exhaustion fassert() crashes
const eTempDir = 'E:\\temp';
if (!fs.existsSync(eTempDir)) {
  try {
    fs.mkdirSync(eTempDir, { recursive: true });
  } catch {}
}
process.env.MONGOMS_TMPDIR = eTempDir;
process.env.TEMP = eTempDir;
process.env.TMP = eTempDir;

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['dist/**', 'node_modules/**'],
    testTimeout: 45000,
    hookTimeout: 45000,
    fileParallelism: false,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
});
