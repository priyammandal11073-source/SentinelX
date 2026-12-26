import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RoleName } from '../models/Role.js';

export interface IAccessTokenPayload {
  sub: string;
  username: string;
  email: string;
  role: RoleName;
  sid?: string;
}

export interface IVerifiedToken extends IAccessTokenPayload {
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

/**
 * Generates a signed, short-lived JWT access token (15m default).
 */
export function generateAccessToken(payload: IAccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

/**
 * Verifies a JWT access token, enforcing HS256 algorithm, issuer, audience, and expiration.
 */
export function verifyAccessToken(token: string): IVerifiedToken {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  return decoded as IVerifiedToken;
}

/**
 * Generates an opaque, cryptographically random refresh token string.
 */
export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

/**
 * Generates a cryptographic SHA-256 hash of any token or API key for persistent storage.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generates a single-use agent enrollment token with the `set_` prefix.
 */
export function generateEnrollmentToken(): string {
  return `set_${crypto.randomBytes(24).toString('hex')}`;
}

/**
 * Generates a high-entropy agent API key with the `agk_live_` prefix.
 */
export function generateAgentApiKey(): string {
  return `agk_live_${crypto.randomBytes(16).toString('hex')}`;
}

/**
 * Generates a deterministic unique agent public ID with the `agt_` prefix.
 */
export function generateAgentId(): string {
  return `agt_${crypto.randomBytes(8).toString('hex')}`;
}

/**
 * Generates an ingestion batch ID with the `bch_` prefix.
 */
export function generateBatchId(): string {
  return `bch_${crypto.randomBytes(8).toString('hex')}`;
}
