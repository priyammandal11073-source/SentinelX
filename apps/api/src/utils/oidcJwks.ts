import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { ApiError } from './errors.js';
import { timingSafeEqualStrings } from './crypto.js';

interface JwkKey {
  kty: string;
  kid?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  crv?: string;
  x?: string;
  y?: string;
}

interface JwksCacheEntry {
  keys: JwkKey[];
  expiresAt: number;
}

const JWKS_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const JWKS_FETCH_TIMEOUT_MS = 8_000;
const ALLOWED_OIDC_ALGS: jwt.Algorithm[] = ['RS256', 'RS384', 'RS512', 'ES256', 'ES384', 'ES512'];

const jwksCache = new Map<string, JwksCacheEntry>();

export function clearOidcJwksCache(): void {
  jwksCache.clear();
}

async function fetchJwksKeys(jwksUri: string, forceRefresh = false): Promise<JwkKey[]> {
  const now = Date.now();
  const cached = jwksCache.get(jwksUri);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.keys;
  }

  const res = await fetch(jwksUri, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(JWKS_FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw ApiError.unauthorized(`Failed to fetch OIDC JWKS from provider (HTTP ${res.status})`, 'OAUTH_JWKS_FETCH_FAILED');
  }

  const data = (await res.json()) as { keys?: JwkKey[] };
  if (!Array.isArray(data?.keys) || data.keys.length === 0) {
    throw ApiError.unauthorized('Provider JWKS response contained no signing keys', 'OAUTH_JWKS_INVALID');
  }

  jwksCache.set(jwksUri, {
    keys: data.keys,
    expiresAt: now + JWKS_CACHE_TTL_MS,
  });

  return data.keys;
}

export interface VerifyOidcIdTokenParams {
  provider: 'google' | 'apple' | 'microsoft';
  idToken: string;
  jwksUri: string;
  expectedAudience: string;
  expectedIssuer: string | string[] | ((iss: string, payload: jwt.JwtPayload) => boolean);
  expectedNonce?: string;
  allowHashedNonce?: boolean;
}

/**
 * Cryptographically verifies an OIDC ID token against the provider's JWKS endpoint.
 * Enforces asymmetric signature algorithm, kid match, issuer, audience, expiry, and mandatory nonce.
 */
export async function verifyOidcIdToken(params: VerifyOidcIdTokenParams): Promise<jwt.JwtPayload> {
  const { provider, idToken, jwksUri, expectedAudience, expectedIssuer, expectedNonce, allowHashedNonce } = params;

  if (!idToken || typeof idToken !== 'string') {
    throw ApiError.unauthorized(`Missing ${provider} ID token`, 'OAUTH_TOKEN_INVALID');
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  if (!decodedComplete || typeof decodedComplete === 'string' || !decodedComplete.header) {
    throw ApiError.unauthorized(`Malformed ${provider} ID token`, 'OAUTH_TOKEN_INVALID');
  }

  const { alg, kid } = decodedComplete.header as { alg?: string; kid?: string };
  if (!alg || !ALLOWED_OIDC_ALGS.includes(alg as jwt.Algorithm)) {
    throw ApiError.unauthorized(`Unsupported ${provider} ID token algorithm`, 'OAUTH_TOKEN_INVALID');
  }

  let keys = await fetchJwksKeys(jwksUri, false);
  let matchingJwk = kid ? keys.find((k) => k.kid === kid) : keys.length === 1 ? keys[0] : undefined;

  // Retry once with cache refresh in case of provider key rotation
  if (!matchingJwk && kid) {
    keys = await fetchJwksKeys(jwksUri, true);
    matchingJwk = keys.find((k) => k.kid === kid);
  }

  if (!matchingJwk) {
    throw ApiError.unauthorized(`Unable to locate signing key for ${provider} ID token`, 'OAUTH_TOKEN_INVALID');
  }

  let publicKey: crypto.KeyObject;
  try {
    publicKey = crypto.createPublicKey({ key: matchingJwk as crypto.JsonWebKey, format: 'jwk' });
  } catch {
    throw ApiError.unauthorized(`Invalid JWK format from ${provider} JWKS`, 'OAUTH_TOKEN_INVALID');
  }

  let verifiedPayload: jwt.JwtPayload;
  try {
    const verifyOptions: jwt.VerifyOptions = {
      algorithms: [alg as jwt.Algorithm],
      audience: expectedAudience,
      clockTolerance: 30,
    };
    if (typeof expectedIssuer === 'string') {
      verifyOptions.issuer = expectedIssuer;
    } else if (Array.isArray(expectedIssuer)) {
      verifyOptions.issuer = expectedIssuer as [string, ...string[]];
    }

    const result = jwt.verify(idToken, publicKey, verifyOptions);
    if (typeof result === 'string' || !result) {
      throw new Error('Unexpected string JWT payload');
    }
    verifiedPayload = result;
  } catch (err: any) {
    throw ApiError.unauthorized(
      `${provider} ID token verification failed: ${err?.message || 'invalid signature or claims'}`,
      'OAUTH_TOKEN_INVALID'
    );
  }

  if (typeof expectedIssuer === 'function') {
    const iss = typeof verifiedPayload.iss === 'string' ? verifiedPayload.iss : '';
    if (!iss || !expectedIssuer(iss, verifiedPayload)) {
      throw ApiError.unauthorized(`${provider} ID token issuer validation failed`, 'OAUTH_TOKEN_INVALID');
    }
  }

  // Strictly enforce nonce whenever expectedNonce was bound to the authorization request
  if (expectedNonce) {
    const tokenNonce = typeof verifiedPayload.nonce === 'string' ? verifiedPayload.nonce : '';
    if (!tokenNonce) {
      throw ApiError.unauthorized(`${provider} ID token missing required nonce`, 'OAUTH_NONCE_MISMATCH');
    }
    const hashedExpected = allowHashedNonce
      ? crypto.createHash('sha256').update(expectedNonce).digest('hex')
      : null;
    const matchesRaw = timingSafeEqualStrings(tokenNonce, expectedNonce);
    const matchesHashed =
      hashedExpected !== null && timingSafeEqualStrings(tokenNonce, hashedExpected);

    if (!matchesRaw && !matchesHashed) {
      throw ApiError.unauthorized(`${provider} ID token nonce mismatch`, 'OAUTH_NONCE_MISMATCH');
    }
  }

  return verifiedPayload;
}
