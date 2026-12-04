import argon2 from 'argon2';
import { env } from '../config/env.js';

/**
 * Validates password complexity against SentinelX policy:
 * Dynamic minimum length (default 8, configurable 8-32), with at least one uppercase letter,
 * one lowercase letter, one number, and one special character.
 */
export function validatePasswordStrength(
  password: string,
  minLength = 8
): { isValid: boolean; message?: string } {
  if (!password || typeof password !== 'string') {
    return { isValid: false, message: 'Password is required' };
  }

  const effectiveMin = Math.max(8, Math.min(32, Math.floor(Number(minLength) || 8)));

  if (password.length < effectiveMin) {
    return {
      isValid: false,
      message: `Password must be at least ${effectiveMin} characters long`,
    };
  }

  if (password.length > 128) {
    return { isValid: false, message: 'Password must not exceed 128 characters' };
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  if (!hasUpper || !hasLower || !hasNumber || !hasSpecial) {
    return {
      isValid: false,
      message: 'Password must contain uppercase letters, lowercase letters, numbers, and special characters',
    };
  }

  return { isValid: true };
}

/**
 * Hashes a plaintext password using Argon2id with calibrated parameters.
 */
export async function hashPassword(password: string, minLength = 8): Promise<string> {
  const validation = validatePasswordStrength(password, minLength);
  if (!validation.isValid) {
    throw new Error(validation.message || 'Invalid password complexity');
  }

  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: env.ARGON2_MEMORY_COST,
    timeCost: env.ARGON2_TIME_COST,
    parallelism: env.ARGON2_PARALLELISM,
  });
}

/**
 * Constant-time verification of a plaintext password against an Argon2id hash.
 */
export async function verifyPassword(hash: string, plaintext: string): Promise<boolean> {
  if (!hash || !plaintext) {
    return false;
  }

  try {
    return await argon2.verify(hash, plaintext);
  } catch (err) {
    return false;
  }
}

