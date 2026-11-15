import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { z } from 'zod';

// Resolve .env path across workspaces, CLI runs, and root execution
const envCandidates = [
  path.resolve(process.cwd(), 'apps/api/.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
];

const resolvedEnvPath = envCandidates.find((candidate) => fs.existsSync(candidate));

// Load environment variables from .env (preserve NODE_ENV in test runners)
if (process.env.NODE_ENV === 'test') {
  if (resolvedEnvPath) {
    dotenv.config({ path: resolvedEnvPath });
  } else {
    dotenv.config();
  }
} else {
  if (resolvedEnvPath) {
    dotenv.config({ path: resolvedEnvPath, override: true });
  } else {
    dotenv.config({ override: true });
  }
}

const envSchema = z.object({
  PORT: z.string().default('3000').transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  MONGO_URI: z.string().default('mongodb://127.0.0.1:27017/sentinelx'),
  INTERNAL_SERVICE_KEY: z.string().default('dev_internal_secret_key_change_in_production'),
  DETECTION_SERVICE_URL: z.string().default('http://127.0.0.1:8000'),

  // JWT Configuration
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters').default('sentinelx_access_secret_development_min_32_characters_long!'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters').default('sentinelx_refresh_secret_development_min_32_characters_long!'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  JWT_ISSUER: z.string().default('sentinelx-api'),
  JWT_AUDIENCE: z.string().default('sentinelx-client'),

  // Cookie & Session Security
  COOKIE_SECRET: z.string().min(16, 'COOKIE_SECRET must be at least 16 characters').default('sentinelx_cookie_secret_dev_key_16_chars!'),

  // Symmetric Data Encryption at Rest (AES-256-GCM)
  SETTINGS_ENCRYPTION_KEY: z.string().min(32, 'SETTINGS_ENCRYPTION_KEY must be at least 32 characters').default('sentinelx_settings_encryption_key_32_bytes_min!'),

  // Argon2id Hashing Parameters
  ARGON2_MEMORY_COST: z.string().default('65536').transform((val) => parseInt(val, 10)), // 64 MB
  ARGON2_TIME_COST: z.string().default('3').transform((val) => parseInt(val, 10)), // 3 iterations
  ARGON2_PARALLELISM: z.string().default('4').transform((val) => parseInt(val, 10)), // 4 threads

  // Admin Seed Credentials
  ADMIN_INITIAL_EMAIL: z.string().email().default('admin@sentinelx.local'),
  ADMIN_INITIAL_USERNAME: z.string().default('admin'),
  ADMIN_INITIAL_PASSWORD: z.string().min(8).optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Environment validation error:', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
