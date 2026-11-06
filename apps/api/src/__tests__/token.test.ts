import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
} from '../utils/token.js';
import { env } from '../config/env.js';

describe('Token Security Utilities', () => {
  const samplePayload = {
    sub: '672b14d8e4b09c1234567801',
    username: 'sec_analyst_1',
    email: 'analyst1@sentinelx.local',
    role: 'SECURITY_ANALYST' as const,
  };

  it('should generate a signed JWT with valid claims and expiration', () => {
    const token = generateAccessToken(samplePayload);
    expect(token).toBeDefined();

    const verified = verifyAccessToken(token);
    expect(verified.sub).toBe(samplePayload.sub);
    expect(verified.username).toBe(samplePayload.username);
    expect(verified.email).toBe(samplePayload.email);
    expect(verified.role).toBe(samplePayload.role);
    expect(verified.iss).toBe(env.JWT_ISSUER);
    expect(verified.aud).toBe(env.JWT_AUDIENCE);
    expect(verified.exp).toBeGreaterThan(verified.iat);
  });

  it('should reject a tampered token signature', () => {
    const token = generateAccessToken(samplePayload);
    const tampered = token.slice(0, -5) + 'xxxxx';

    expect(() => verifyAccessToken(tampered)).toThrow();
  });

  it('should reject an expired access token', () => {
    // Generate an already expired token
    const expiredToken = jwt.sign(samplePayload, env.JWT_ACCESS_SECRET, {
      expiresIn: '-1s',
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    expect(() => verifyAccessToken(expiredToken)).toThrow();
  });

  it('should reject a token with incorrect audience or issuer', () => {
    const invalidAudienceToken = jwt.sign(samplePayload, env.JWT_ACCESS_SECRET, {
      expiresIn: '15m',
      issuer: env.JWT_ISSUER,
      audience: 'wrong-audience',
    });

    expect(() => verifyAccessToken(invalidAudienceToken)).toThrow();
  });

  it('should generate cryptographically random refresh tokens and hash them with SHA-256', () => {
    const token1 = generateRefreshToken();
    const token2 = generateRefreshToken();

    expect(token1).toBeDefined();
    expect(token2).toBeDefined();
    expect(token1).not.toEqual(token2);
    expect(token1.length).toBeGreaterThanOrEqual(48);

    const hash1 = hashToken(token1);
    const hash2 = hashToken(token2);
    expect(hash1).toHaveLength(64); // SHA-256 hex is 64 chars
    expect(hash1).not.toEqual(hash2);

    // Hash is deterministic
    expect(hashToken(token1)).toEqual(hash1);
  });
});

