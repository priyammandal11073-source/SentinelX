import { defineConfig } from 'vitest/config';
import fs from 'fs';
import path from 'path';

// Route MongoMemoryServer temp directory inside the workspace (still on drive E locally, and portable on Linux CI)
const tempDir = process.env.MONGOMS_TMPDIR || path.resolve(__dirname, '.vitest-tmp');
if (!fs.existsSync(tempDir)) {
  try {
    fs.mkdirSync(tempDir, { recursive: true });
  } catch {}
}
process.env.MONGOMS_TMPDIR = tempDir;
process.env.TEMP = tempDir;
process.env.TMP = tempDir;

export default defineConfig({
  envDir: tempDir,
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['dist/**', 'node_modules/**'],
    testTimeout: 45000,
    hookTimeout: 45000,
    fileParallelism: false,
    pool: 'forks',
    maxWorkers: 1,
  },
});
