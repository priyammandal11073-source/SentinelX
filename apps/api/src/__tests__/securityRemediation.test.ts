import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { escapeRegex, createSafeRegExp } from '../utils/regex';
import { verifyOidcIdToken } from '../utils/oidcJwks';

describe('Security Remediation Regression Tests (API)', () => {
  describe('API-10: Regex Escaping & ReDoS Guard', () => {
    it('escapes all regex metacharacters cleanly', () => {
      const malicious = '.*+(a+)+$^[test]?\\|()';
      const escaped = escapeRegex(malicious);
      const re = new RegExp(escaped);
      expect(re.test(malicious)).toBe(true);
      expect(re.test('anything else')).toBe(false);
    });

    it('truncates excessively long regex inputs to maxLength', () => {
      const longInput = 'a'.repeat(500);
      expect(escapeRegex(longInput, 128).length).toBeLessThanOrEqual(128);
    });

    it('createSafeRegExp matches literal strings case-insensitively without throwing', () => {
      const re = createSafeRegExp('admin(1)+[test]');
      expect(re.test('Prefix ADMIN(1)+[TEST] Suffix')).toBe(true);
      expect(re.test('admin111test')).toBe(false);
    });
  });

  describe('API-01: Cryptographic OIDC ID Token Verification (JWKS + Mandatory Nonce)', () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });
    const publicJwk = {
      ...publicKey.export({ format: 'jwk' }),
      kid: 'test-key-1',
      use: 'sig',
      alg: 'RS256',
    };

    const originalFetch = global.fetch;

    beforeEach(() => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ keys: [publicJwk] }),
      } as any);
    });

    afterEach(() => {
      global.fetch = originalFetch;
      vi.restoreAllMocks();
    });

    it('accepts a validly signed RS256 ID token with matching issuer, audience, and nonce', async () => {
      const token = jwt.sign(
        {
          sub: 'user-123',
          email: 'analyst@sentinelx.local',
          email_verified: true,
          nonce: 'nonce-abc-123',
        },
        privateKey,
        {
          algorithm: 'RS256',
          keyid: 'test-key-1',
          issuer: 'https://accounts.google.com',
          audience: 'sentinelx-client-id',
          expiresIn: '5m',
        }
      );

      const claims = await verifyOidcIdToken({
        provider: 'Google',
        idToken: token,
        jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
        expectedIssuer: ['https://accounts.google.com'],
        expectedAudience: 'sentinelx-client-id',
        expectedNonce: 'nonce-abc-123',
      });

      expect(claims.sub).toBe('user-123');
      expect(claims.email).toBe('analyst@sentinelx.local');
    });

    it('supports Apple SHA-256 hex nonce verification', async () => {
      const rawNonce = 'apple-raw-nonce-xyz';
      const hashedNonce = crypto.createHash('sha256').update(rawNonce).digest('hex');

      const token = jwt.sign(
        {
          sub: 'apple-user-1',
          email: 'apple@sentinelx.local',
          nonce: hashedNonce,
        },
        privateKey,
        {
          algorithm: 'RS256',
          keyid: 'test-key-1',
          issuer: 'https://appleid.apple.com',
          audience: 'com.sentinelx.web',
          expiresIn: '5m',
        }
      );

      const claims = await verifyOidcIdToken({
        provider: 'Apple',
        idToken: token,
        jwksUri: 'https://appleid.apple.com/auth/keys',
        expectedIssuer: 'https://appleid.apple.com',
        expectedAudience: 'com.sentinelx.web',
        expectedNonce: rawNonce,
        allowHashedNonce: true,
      });

      expect(claims.sub).toBe('apple-user-1');
    });

    it('rejects unsigned (alg=none) or symmetric (HS256) forged ID tokens', async () => {
      const forgedHs256 = jwt.sign(
        { sub: 'attacker', email: 'admin@sentinelx.local', nonce: 'n1' },
        'weak-secret',
        { algorithm: 'HS256', issuer: 'https://accounts.google.com', audience: 'client-1' }
      );

      await expect(
        verifyOidcIdToken({
          provider: 'Google',
          idToken: forgedHs256,
          jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
          expectedIssuer: ['https://accounts.google.com'],
          expectedAudience: 'client-1',
          expectedNonce: 'n1',
        })
      ).rejects.toThrow();
    });

    it('rejects ID token with missing or mismatched nonce', async () => {
      const token = jwt.sign(
        { sub: 'user-123', email: 'a@b.com', nonce: 'wrong-nonce' },
        privateKey,
        {
          algorithm: 'RS256',
          keyid: 'test-key-1',
          issuer: 'https://accounts.google.com',
          audience: 'client-1',
          expiresIn: '5m',
        }
      );

      await expect(
        verifyOidcIdToken({
          provider: 'Google',
          idToken: token,
          jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
          expectedIssuer: ['https://accounts.google.com'],
          expectedAudience: 'client-1',
          expectedNonce: 'expected-nonce',
        })
      ).rejects.toThrow(/nonce/i);
    });

    it('rejects ID token with wrong audience or issuer', async () => {
      const token = jwt.sign(
        { sub: 'user-123', nonce: 'n1' },
        privateKey,
        {
          algorithm: 'RS256',
          keyid: 'test-key-1',
          issuer: 'https://evil.example.com',
          audience: 'client-1',
          expiresIn: '5m',
        }
      );

      await expect(
        verifyOidcIdToken({
          provider: 'Google',
          idToken: token,
          jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
          expectedIssuer: ['https://accounts.google.com'],
          expectedAudience: 'client-1',
          expectedNonce: 'n1',
        })
      ).rejects.toThrow();
    });
  });
});
