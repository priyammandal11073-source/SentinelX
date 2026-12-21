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

  // OAuth Authentication Providers Configuration
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/auth/oauth/google/callback'),

  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  GITHUB_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/auth/oauth/github/callback'),

  APPLE_CLIENT_ID: z.string().optional(),
  APPLE_TEAM_ID: z.string().optional(),
  APPLE_KEY_ID: z.string().optional(),
  APPLE_PRIVATE_KEY: z.string().optional(),
  APPLE_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/auth/oauth/apple/callback'),

  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_TENANT_ID: z.string().default('common'),
  MICROSOFT_CALLBACK_URL: z.string().default('http://localhost:3000/api/v1/auth/oauth/microsoft/callback'),

  // WebAuthn / Passkey Configuration
  WEBAUTHN_RP_NAME: z.string().default('SentinelX SOC'),
  WEBAUTHN_RP_ID: z.string().optional(),
  WEBAUTHN_ORIGIN: z.string().optional(),

  // Client Redirect Base URL (Frontend Portal)
  OAUTH_FRONTEND_REDIRECT_URL: z.string().default('http://localhost:5173/login'),

  // Trusted Python executable for UI Audit CLI execution (optional explicit override)
  AUDIT_PYTHON_EXECUTABLE: z.string().optional(),

  // Production Security Override Flag (Only for non-production testing)
  ALLOW_INSECURE_DEV_SECRETS: z.string().default('false').transform((val) => val === 'true'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('[Config Error] Environment validation failed:', parsedEnv.error.format());
  process.exit(1);
}

// Strict Production Startup Validation
if (parsedEnv.data.NODE_ENV === 'production' && !parsedEnv.data.ALLOW_INSECURE_DEV_SECRETS) {
  const securityViolations: string[] = [];

  if (parsedEnv.data.JWT_ACCESS_SECRET === 'sentinelx_access_secret_development_min_32_characters_long!') {
    securityViolations.push('JWT_ACCESS_SECRET is set to the default development secret');
  }
  if (parsedEnv.data.JWT_REFRESH_SECRET === 'sentinelx_refresh_secret_development_min_32_characters_long!') {
    securityViolations.push('JWT_REFRESH_SECRET is set to the default development secret');
  }
  if (parsedEnv.data.COOKIE_SECRET === 'sentinelx_cookie_secret_dev_key_16_chars!') {
    securityViolations.push('COOKIE_SECRET is set to the default development secret');
  }
  if (parsedEnv.data.SETTINGS_ENCRYPTION_KEY === 'sentinelx_settings_encryption_key_32_bytes_min!') {
    securityViolations.push('SETTINGS_ENCRYPTION_KEY is set to the default development key');
  }
  if (parsedEnv.data.INTERNAL_SERVICE_KEY === 'dev_internal_secret_key_change_in_production') {
    securityViolations.push('INTERNAL_SERVICE_KEY is set to the default development key');
  }

  if (securityViolations.length > 0) {
    console.error('\n================================================================================');
    console.error(' [FATAL] PRODUCTION SECURITY VIOLATION');
    console.error(' SentinelX cannot start in production mode with default credentials/keys:');
    for (const violation of securityViolations) {
      console.error(`  - ${violation}`);
    }
    console.error('\nPlease generate cryptographically secure random values (e.g. openssl rand -hex 32)');
    console.error('and configure them in your environment or .env file before starting.');
    console.error('To temporarily bypass in non-production environments, set ALLOW_INSECURE_DEV_SECRETS=true');
    console.error('================================================================================\n');
    process.exit(1);
  }
}

export const env = parsedEnv.data;
