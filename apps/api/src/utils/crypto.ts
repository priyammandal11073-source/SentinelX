import crypto from 'crypto';
import { env } from '../config/env.js';
import { ApiError } from './errors.js';

// Derive 32-byte (256-bit) encryption key from environment secret
function getEncryptionKey(): Buffer {
  return crypto.createHash('sha256').update(env.SETTINGS_ENCRYPTION_KEY).digest();
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96-bit IV recommended for AES-GCM
const PREFIX = 'enc:v1:';

/**
 * Checks whether a given string is in authenticated ciphertext format.
 */
export function isEncryptedValue(val: unknown): boolean {
  return typeof val === 'string' && val.startsWith(PREFIX);
}

/**
 * Encrypts a plaintext string using AES-256-GCM with a unique 96-bit IV and 128-bit authentication tag.
 * Returns formatted ciphertext: `enc:v1:<iv_hex>:<authTag_hex>:<ciphertext_hex>`
 */
export function encryptSettingValue(plaintext: string): string {
  if (typeof plaintext !== 'string') {
    plaintext = String(plaintext);
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
  ciphertext += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext}`;
}

/**
 * Decrypts an authenticated ciphertext string back into plaintext utf8.
 * Verifies authenticity with AES-GCM tag.
 */
export function decryptSettingValue(ciphertextWithMetadata: string): string {
  if (!isEncryptedValue(ciphertextWithMetadata)) {
    // If not encrypted (e.g. legacy or unencrypted fallback), return as-is
    return ciphertextWithMetadata;
  }

  try {
    const raw = ciphertextWithMetadata.substring(PREFIX.length);
    const parts = raw.split(':');

    if (parts.length !== 3) {
      throw new Error('Malformed encrypted payload format');
    }

    const [ivHex, authTagHex, ciphertextHex] = parts;

    if (!ivHex || !authTagHex || ciphertextHex === undefined) {
      throw new Error('Malformed encrypted payload format');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    if (iv.length !== IV_LENGTH || authTag.length !== 16) {
      throw new Error('Invalid AES-GCM IV or authentication tag length');
    }

    const key = getEncryptionKey();

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: 16 });
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertextHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (err: any) {
    throw ApiError.internal(
      'Failed to decrypt sensitive system setting: cryptographic authentication error or invalid key'
    );
  }
}

/**
 * Constant-time string comparison using crypto.timingSafeEqual.
 * Rejects empty or non-string inputs safely without leaking length timing.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
