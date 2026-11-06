import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../utils/password.js';

describe('Password Security & Argon2id Hashing', () => {
  it('should validate password complexity rules', () => {
    // Too short
    expect(validatePasswordStrength('Short1!').isValid).toBe(false);

    // Missing uppercase
    expect(validatePasswordStrength('nouppercase123!').isValid).toBe(false);

    // Missing lowercase
    expect(validatePasswordStrength('NOLOWERCASE123!').isValid).toBe(false);

    // Missing number
    expect(validatePasswordStrength('NoNumbersHere!@').isValid).toBe(false);

    // Missing special character
    expect(validatePasswordStrength('NoSpecialChars123').isValid).toBe(false);

    // Valid passwords
    expect(validatePasswordStrength('ValidP@ssw0rd2026!').isValid).toBe(true);
    expect(validatePasswordStrength('SentinelX#Admin99').isValid).toBe(true);
  });

  it('should hash a valid password using Argon2id and verify correctly', async () => {
    const rawPassword = 'SecureP@ssw0rd2026!';
    const hash = await hashPassword(rawPassword);

    expect(hash).toBeDefined();
    expect(hash.startsWith('$argon2id$')).toBe(true);

    const isMatch = await verifyPassword(hash, rawPassword);
    expect(isMatch).toBe(true);

    const isWrongMatch = await verifyPassword(hash, 'WrongPassword123!');
    expect(isWrongMatch).toBe(false);
  });

  it('should reject hashing when password does not meet complexity', async () => {
    await expect(hashPassword('weak')).rejects.toThrow();
  });

  it('should produce different salts and hashes for identical plaintext passwords', async () => {
    const password = 'IdenticalPassword123!';
    const hash1 = await hashPassword(password);
    const hash2 = await hashPassword(password);

    expect(hash1).not.toEqual(hash2);
    expect(await verifyPassword(hash1, password)).toBe(true);
    expect(await verifyPassword(hash2, password)).toBe(true);
  });
});

