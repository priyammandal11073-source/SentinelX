import { describe, it, expect } from 'vitest';
import { env, validateProductionEnvironment, type ParsedEnv } from '../config/env.js';

function makeValidProdEnv(overrides: Partial<ParsedEnv> = {}): ParsedEnv {
  return {
    ...env,
    NODE_ENV: 'production',
    ALLOW_INSECURE_DEV_SECRETS: false,
    MONGO_URI: 'mongodb://sentinelx_app:StrongEncodedPass99@sentinelx-mongo:27017/sentinelx?authSource=sentinelx',
    INTERNAL_SERVICE_KEY: 'a'.repeat(48),
    JWT_ACCESS_SECRET: 'b'.repeat(48),
    JWT_REFRESH_SECRET: 'c'.repeat(48),
    COOKIE_SECRET: 'd'.repeat(32),
    SETTINGS_ENCRYPTION_KEY: 'e'.repeat(48),
    ADMIN_INITIAL_PASSWORD: 'UniqueProdAdminPassword!9876',
    ...overrides,
  };
}

describe('Production Environment Security Validation (ENV-04)', () => {
  it('accepts a properly hardened production configuration', () => {
    const violations = validateProductionEnvironment(makeValidProdEnv());
    expect(violations).toEqual([]);
  });

  it('skips production checks in development and test modes', () => {
    const devViolations = validateProductionEnvironment({
      ...env,
      NODE_ENV: 'development',
      ALLOW_INSECURE_DEV_SECRETS: true,
    });
    const testViolations = validateProductionEnvironment({
      ...env,
      NODE_ENV: 'test',
      ALLOW_INSECURE_DEV_SECRETS: true,
    });
    expect(devViolations).toEqual([]);
    expect(testViolations).toEqual([]);
  });

  it('forbids ALLOW_INSECURE_DEV_SECRETS=true in production', () => {
    const violations = validateProductionEnvironment(
      makeValidProdEnv({ ALLOW_INSECURE_DEV_SECRETS: true })
    );
    expect(violations.some((v) => v.includes('ALLOW_INSECURE_DEV_SECRETS'))).toBe(true);
  });

  it('rejects identical JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in production', () => {
    const shared = 'x'.repeat(48);
    const violations = validateProductionEnvironment(
      makeValidProdEnv({ JWT_ACCESS_SECRET: shared, JWT_REFRESH_SECRET: shared })
    );
    expect(violations.some((v) => v.includes('distinct'))).toBe(true);
  });

  it('rejects short INTERNAL_SERVICE_KEY (<32 chars) in production', () => {
    const violations = validateProductionEnvironment(
      makeValidProdEnv({ INTERNAL_SERVICE_KEY: 'too-short-key' })
    );
    expect(violations.some((v) => v.includes('at least 32 characters'))).toBe(true);
  });

  it('rejects compromised historical default admin password in production', () => {
    const compromised = ['Admin', 'P@ssw0rd', '2026!'].join('');
    const violations = validateProductionEnvironment(
      makeValidProdEnv({ ADMIN_INITIAL_PASSWORD: compromised })
    );
    expect(violations.some((v) => v.includes('ADMIN_INITIAL_PASSWORD'))).toBe(true);
  });

  it('rejects unauthenticated localhost MONGO_URI in production', () => {
    const violations = validateProductionEnvironment(
      makeValidProdEnv({ MONGO_URI: 'mongodb://127.0.0.1:27017/sentinelx' })
    );
    expect(violations.some((v) => v.includes('MONGO_URI'))).toBe(true);
  });

  it('allows authenticated localhost MONGO_URI in production', () => {
    const violations = validateProductionEnvironment(
      makeValidProdEnv({ MONGO_URI: 'mongodb://sentinelx_app:Secret123@127.0.0.1:27017/sentinelx?authSource=sentinelx' })
    );
    expect(violations).toEqual([]);
  });
});
