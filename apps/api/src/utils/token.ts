import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RoleName } from '../models/Role.js';

export interface IAccessTokenPayload {
  sub: string;
  username: string;
  email: string;
  role: RoleName;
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
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

/**
 * Verifies a JWT access token, enforcing issuer, audience, and expiration.
 */
export function verifyAccessToken(token: string): IVerifiedToken {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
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
 * Generates a cryptographic SHA-256 hash of a refresh token for storage.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

