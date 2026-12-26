import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User, IUser } from '../models/User.js';
import { Role, IRole } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { OAuthStateRecord } from '../models/OAuthStateRecord.js';
import { generateAccessToken, generateRefreshToken, hashToken } from '../utils/token.js';
import { recordAudit } from './auditService.js';
import { AuthService } from './authService.js';
import { MfaService } from './mfaService.js';
import { ApiError } from '../utils/errors.js';
import { env } from '../config/env.js';
import { verifyOidcIdToken } from '../utils/oidcJwks.js';

export type OAuthProviderName = 'google' | 'apple' | 'github' | 'microsoft';

export interface OAuthVerifiedProfile {
  provider: OAuthProviderName;
  provider_user_id: string;
  email?: string;
  email_verified: boolean;
  first_name: string;
  last_name: string;
  avatar_url?: string;
}

export interface OAuthSessionResult {
  mfaRequired?: boolean;
  mfaToken?: string;
  rememberMe?: boolean;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    username: string;
    email: string;
    role: string;
    profile: {
      first_name: string;
      last_name: string;
      title?: string;
      department?: string;
      avatar_url?: string;
    };
  };
}

export class OAuthService {
  /**
   * Check if a provider is configured with necessary credentials in the current environment.
   */
  static isProviderConfigured(provider: OAuthProviderName): boolean {
    switch (provider) {
      case 'google':
        return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
      case 'github':
        return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
      case 'apple':
        return Boolean(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY);
      case 'microsoft':
        return Boolean(env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET);
      default:
        return false;
    }
  }

  /**
   * Get configuration status for all providers.
   */
  static getProviderStatuses(): Record<OAuthProviderName, boolean> {
    return {
      google: this.isProviderConfigured('google'),
      github: this.isProviderConfigured('github'),
      apple: this.isProviderConfigured('apple'),
      microsoft: this.isProviderConfigured('microsoft'),
    };
  }

  private static inMemoryStateStore = new Map<
    string,
    {
      stateToken: string;
      sessionId?: string;
      provider: OAuthProviderName;
      codeVerifier?: string;
      nonce: string;
      rememberMe: boolean;
      expiresAt: number;
      isConsumed: boolean;
    }
  >();

  private static readonly MAX_IN_MEMORY_STATES = 10_000;
  private static pendingStatePromises = new Map<string, Promise<any>>();

  private static pruneInMemoryStateStore(): void {
    const now = Date.now();
    for (const [key, entry] of this.inMemoryStateStore.entries()) {
      if (entry.isConsumed || entry.expiresAt <= now) {
        this.inMemoryStateStore.delete(key);
      }
    }
    while (this.inMemoryStateStore.size >= this.MAX_IN_MEMORY_STATES) {
      const oldestKey = this.inMemoryStateStore.keys().next().value;
      if (oldestKey === undefined) break;
      this.inMemoryStateStore.delete(oldestKey);
    }
  }

  /**
   * Reset in-memory state store (useful for tests).
   */
  static clearStateStore(): void {
    this.inMemoryStateStore.clear();
    this.pendingStatePromises.clear();
  }

  /**
   * Store state record in memory and in MongoDB (when connected).
   */
  static async storeStateRecord(record: {
    stateToken: string;
    sessionId?: string;
    provider: OAuthProviderName;
    codeVerifier?: string;
    nonce: string;
    rememberMe?: boolean;
    expiresAt: number;
    isConsumed: boolean;
  }): Promise<void> {
    const normalizedRecord = {
      ...record,
      rememberMe: record.rememberMe !== false,
    };
    this.pruneInMemoryStateStore();
    this.inMemoryStateStore.set(record.stateToken, normalizedRecord);
    if (mongoose.connection?.readyState === 1) {
      try {
        await OAuthStateRecord.create({
          state_token: record.stateToken,
          session_id: record.sessionId,
          provider: record.provider,
          code_verifier: record.codeVerifier,
          nonce: record.nonce,
          remember_me: normalizedRecord.rememberMe,
          is_consumed: record.isConsumed,
          expires_at: new Date(record.expiresAt),
        });
      } catch {
        // Silently catch duplicate or indexing errors in test runners
      }
    }
  }

  /**
   * Generate an opaque, cryptographically random OAuth state token.
   * PKCE codeVerifier and nonce are held server-side, never exposed in the URL.
   */
  static generateStateToken(
    provider: OAuthProviderName,
    options?: { codeVerifier?: string; sessionId?: string; nonce?: string; rememberMe?: boolean }
  ): string {
    const stateToken = crypto.randomBytes(32).toString('hex');
    const nonce = options?.nonce || crypto.randomBytes(16).toString('hex');
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    const rememberMe = options?.rememberMe !== false;

    const record = {
      stateToken,
      sessionId: options?.sessionId,
      provider,
      codeVerifier: options?.codeVerifier,
      nonce,
      rememberMe,
      expiresAt,
      isConsumed: false,
    };

    this.pruneInMemoryStateStore();
    this.inMemoryStateStore.set(stateToken, record);

    if (mongoose.connection?.readyState === 1) {
      const p = OAuthStateRecord.create({
        state_token: record.stateToken,
        session_id: record.sessionId,
        provider: record.provider,
        code_verifier: record.codeVerifier,
        nonce: record.nonce,
        remember_me: rememberMe,
        is_consumed: record.isConsumed,
        expires_at: new Date(record.expiresAt),
      })
        .catch((err) => {
          console.error('[OAuthService] Failed to persist OAuth state record to MongoDB:', err?.message || err);
        })
        .finally(() => {
          this.pendingStatePromises.delete(stateToken);
        });
      this.pendingStatePromises.set(stateToken, p);
    }

    return stateToken;
  }

  /**
   * Consume and invalidate a server-stored OAuth state record.
   * Atomically executes findOneAndUpdate in MongoDB (when connected) to guarantee
   * that concurrent callbacks cannot both succeed, and falls back to in-memory store.
   * Validates provider, expiration, replay (isConsumed), and optional session binding.
   */
  static async consumeStateRecord(
    stateToken: string,
    expectedProvider?: OAuthProviderName,
    sessionBinding?: string
  ): Promise<{
    isValid: boolean;
    provider: OAuthProviderName;
    codeVerifier?: string;
    nonce?: string;
    rememberMe?: boolean;
    errorReason?: string;
  }> {
    if (!stateToken || typeof stateToken !== 'string') {
      return { isValid: false, provider: expectedProvider || 'google', errorReason: 'MISSING_STATE' };
    }

    // Await any in-flight MongoDB insertion for this state token to eliminate race conditions
    const pendingPromise = this.pendingStatePromises.get(stateToken);
    if (pendingPromise) {
      try {
        await pendingPromise;
      } catch {
        // Fallback
      }
      this.pendingStatePromises.delete(stateToken);
    }

    // 1. Primary path when MongoDB is connected: Atomic findOneAndUpdate
    if (mongoose.connection?.readyState === 1) {
      try {
        const atomicFilter: Record<string, any> = {
          state_token: stateToken,
          is_consumed: false,
          expires_at: { $gt: new Date() },
        };

        if (expectedProvider) {
          atomicFilter.provider = expectedProvider;
        }

        if (sessionBinding) {
          atomicFilter.session_id = sessionBinding;
        } else {
          atomicFilter.session_id = { $in: [null, undefined] };
        }

        const doc = await OAuthStateRecord.findOneAndUpdate(
          atomicFilter,
          {
            $set: { is_consumed: true },
          },
          { new: false } // Returns document before update
        );

        if (!doc) {
          // Document was not consumed. Determine specific reason without mutating legitimate state:
          const existing = await OAuthStateRecord.findOne({ state_token: stateToken });
          if (existing) {
            if (existing.is_consumed) {
              return { isValid: false, provider: existing.provider as OAuthProviderName, errorReason: 'STATE_REPLAY' };
            }
            if (existing.expires_at <= new Date()) {
              return { isValid: false, provider: existing.provider as OAuthProviderName, errorReason: 'STATE_EXPIRED' };
            }
            if (expectedProvider && existing.provider !== expectedProvider) {
              return { isValid: false, provider: existing.provider as OAuthProviderName, errorReason: 'PROVIDER_MISMATCH' };
            }
            if (existing.session_id && existing.session_id !== sessionBinding) {
              return { isValid: false, provider: existing.provider as OAuthProviderName, errorReason: 'SESSION_MISMATCH' };
            }
          }

          // Never fall back to process-local inMemoryStateStore when MongoDB is connected
          return { isValid: false, provider: expectedProvider || 'google', errorReason: 'STATE_NOT_FOUND' };
        }

        // Atomically matched all filters (state_token, provider, session_id, unconsumed, unexpired)
        const mem = this.inMemoryStateStore.get(stateToken);
        if (mem) {
          mem.isConsumed = true;
        }

        return {
          isValid: true,
          provider: doc.provider as OAuthProviderName,
          codeVerifier: doc.code_verifier,
          nonce: doc.nonce || '',
          rememberMe: doc.remember_me !== false,
        };
      } catch {
        // Fail closed when MongoDB is connected but state verification errors (prevent multi-instance replay)
        return { isValid: false, provider: expectedProvider || 'google', errorReason: 'STATE_STORE_ERROR' };
      }
    }

    // 2. In-memory store path (used only when MongoDB is disconnected, e.g. unit tests)
    const record = this.inMemoryStateStore.get(stateToken);

    if (!record) {
      return { isValid: false, provider: expectedProvider || 'google', errorReason: 'STATE_NOT_FOUND' };
    }

    if (record.isConsumed) {
      return { isValid: false, provider: record.provider, errorReason: 'STATE_REPLAY' };
    }

    if (Date.now() > record.expiresAt) {
      record.isConsumed = true;
      return { isValid: false, provider: record.provider, errorReason: 'STATE_EXPIRED' };
    }

    if (expectedProvider && record.provider !== expectedProvider) {
      return { isValid: false, provider: record.provider, errorReason: 'PROVIDER_MISMATCH' };
    }

    if (record.sessionId && record.sessionId !== sessionBinding) {
      return { isValid: false, provider: record.provider, errorReason: 'SESSION_MISMATCH' };
    }

    // Atomically consume state ONLY when all expected values match
    record.isConsumed = true;

    return {
      isValid: true,
      provider: record.provider,
      codeVerifier: record.codeVerifier,
      nonce: record.nonce,
      rememberMe: record.rememberMe !== false,
    };
  }

  /**
   * Invalidate state token immediately upon failure or cancellation.
   */
  static async invalidateState(stateToken: string): Promise<void> {
    if (!stateToken) return;
    const record = this.inMemoryStateStore.get(stateToken);
    if (record) {
      record.isConsumed = true;
      this.inMemoryStateStore.set(stateToken, record);
    }
    if (mongoose.connection?.readyState === 1) {
      try {
        await OAuthStateRecord.updateOne(
          { state_token: stateToken },
          { $set: { is_consumed: true } }
        );
      } catch {
        // Fallback
      }
    }
  }

  /**
   * Parse and validate an OAuth state token.
   * Checks server memory store first, then legacy HMAC signature if needed.
   */
  static parseAndValidateState(
    state: string,
    expectedProvider?: OAuthProviderName
  ): {
    provider: OAuthProviderName;
    nonce: string;
    timestamp: number;
    codeVerifier?: string;
    isValid: boolean;
  } {
    if (!state || typeof state !== 'string') {
      return { provider: expectedProvider || 'google', nonce: '', timestamp: 0, isValid: false };
    }

    // Check in-memory state store
    const stored = this.inMemoryStateStore.get(state);
    if (stored) {
      const now = Date.now();
      const isExpired = now > stored.expiresAt;
      const providerMismatch = Boolean(expectedProvider && stored.provider !== expectedProvider);
      const isValid = !stored.isConsumed && !isExpired && !providerMismatch;

      return {
        provider: stored.provider,
        nonce: stored.nonce,
        timestamp: stored.expiresAt - 10 * 60 * 1000,
        codeVerifier: stored.codeVerifier,
        isValid,
      };
    }

    // Stateless HMAC state tokens are rejected to guarantee single-use server-side replay protection.
    return { provider: expectedProvider || 'google', nonce: '', timestamp: 0, isValid: false };
  }

  /**
   * Validate cryptographically secure state token to mitigate CSRF and replay attacks.
   */
  static validateState(state: string, expectedProvider: OAuthProviderName): boolean {
    return this.parseAndValidateState(state, expectedProvider).isValid;
  }

  /**
   * Generate opaque random state and authorization URL for a given provider.
   * PKCE codeVerifier and nonce are kept strictly server-side.
   */
  static generateAuthorizationFlow(
    provider: OAuthProviderName,
    sessionId?: string,
    rememberMe = true
  ): {
    authorizationUrl: string;
    state: string;
    nonce: string;
  } {
    if (!['google', 'apple', 'github', 'microsoft'].includes(provider)) {
      throw ApiError.badRequest(`Unsupported OAuth provider: ${provider}`, 'OAUTH_PROVIDER_UNSUPPORTED');
    }

    if (!this.isProviderConfigured(provider)) {
      throw ApiError.badRequest(
        `OAuth provider '${provider}' is not configured on this SentinelX server. Missing credentials in environment.`,
        'OAUTH_PROVIDER_NOT_CONFIGURED'
      );
    }

    // Generate high-entropy PKCE code verifier and S256 challenge
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const nonce = crypto.randomBytes(16).toString('hex');

    // Generate opaque 32-byte hex state token bound to sessionId and verifier
    const state = this.generateStateToken(provider, {
      codeVerifier,
      sessionId,
      nonce,
      rememberMe,
    });

    let authorizationUrl = '';

    switch (provider) {
      case 'google': {
        const params = new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID!,
          redirect_uri: env.GOOGLE_CALLBACK_URL,
          response_type: 'code',
          scope: 'openid email profile',
          access_type: 'online',
          state, // Opaque token only! codeVerifier is NEVER exposed in the URL.
          nonce,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          prompt: 'select_account',
        });
        authorizationUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
        break;
      }
      case 'github': {
        const params = new URLSearchParams({
          client_id: env.GITHUB_CLIENT_ID!,
          redirect_uri: env.GITHUB_CALLBACK_URL,
          scope: 'read:user user:email',
          state, // Opaque token only!
        });
        authorizationUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;
        break;
      }
      case 'apple': {
        const appleNonce = crypto.createHash('sha256').update(nonce).digest('hex');
        const params = new URLSearchParams({
          client_id: env.APPLE_CLIENT_ID!,
          redirect_uri: env.APPLE_CALLBACK_URL,
          response_type: 'code id_token',
          response_mode: 'form_post',
          scope: 'name email',
          state, // Opaque token only!
          nonce: appleNonce,
        });
        authorizationUrl = `https://appleid.apple.com/auth/authorize?${params.toString()}`;
        break;
      }
      case 'microsoft': {
        const tenant = env.MICROSOFT_TENANT_ID || 'common';
        const params = new URLSearchParams({
          client_id: env.MICROSOFT_CLIENT_ID!,
          redirect_uri: env.MICROSOFT_CALLBACK_URL,
          response_type: 'code',
          response_mode: 'query',
          scope: 'openid email profile User.Read',
          state,
          nonce,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          prompt: 'select_account',
        });
        authorizationUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/authorize?${params.toString()}`;
        break;
      }
    }

    return { authorizationUrl, state, nonce };
  }

  /**
   * Exchange authorization code and verify identity with provider.
   * Can be overridden in tests via mock handler.
   */
  static async verifyProviderCode(
    provider: OAuthProviderName,
    code: string,
    options?: { codeVerifier?: string; nonce?: string }
  ): Promise<OAuthVerifiedProfile> {
    switch (provider) {
      case 'google':
        return this.verifyGoogle(code, options?.codeVerifier, options?.nonce);
      case 'github':
        return this.verifyGitHub(code);
      case 'apple':
        return this.verifyApple(code, options?.nonce);
      case 'microsoft':
        return this.verifyMicrosoft(code, options?.codeVerifier, options?.nonce);
      default:
        throw ApiError.badRequest(`Unsupported provider: ${provider}`, 'OAUTH_PROVIDER_UNSUPPORTED');
    }
  }

  /**
   * Google OAuth2 / OpenID Connect verification.
   */
  private static async verifyGoogle(
    code: string,
    codeVerifier?: string,
    expectedNonce?: string
  ): Promise<OAuthVerifiedProfile> {
    const bodyParams: Record<string, string> = {
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: env.GOOGLE_CALLBACK_URL,
      grant_type: 'authorization_code',
    };

    if (codeVerifier) {
      bodyParams.code_verifier = codeVerifier;
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(bodyParams),
      signal: AbortSignal.timeout(8_000),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => '');
      console.warn(`[OAuthService] Google token exchange failed (HTTP ${tokenRes.status}):`, errBody.slice(0, 200));
      throw ApiError.unauthorized('Google token exchange failed', 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;
    const idToken = tokenData.id_token;

    // Cryptographically verify Google OIDC ID token against Google's JWKS
    const verifiedClaims = await verifyOidcIdToken({
      provider: 'google',
      idToken,
      jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
      expectedAudience: env.GOOGLE_CLIENT_ID!,
      expectedIssuer: ['https://accounts.google.com', 'accounts.google.com'],
      expectedNonce,
    });

    const verifiedSub = typeof verifiedClaims.sub === 'string' ? verifiedClaims.sub : '';
    if (!verifiedSub) {
      throw ApiError.unauthorized('Google ID token missing subject claim', 'OAUTH_TOKEN_INVALID');
    }

    let firstName = (verifiedClaims.given_name as string) || (typeof verifiedClaims.name === 'string' ? verifiedClaims.name.split(' ')[0] : '') || 'Analyst';
    let lastName = (verifiedClaims.family_name as string) || (typeof verifiedClaims.name === 'string' ? verifiedClaims.name.split(' ').slice(1).join(' ') : '') || 'SecOps';
    let avatarUrl = typeof verifiedClaims.picture === 'string' ? verifiedClaims.picture : undefined;
    let email = typeof verifiedClaims.email === 'string' ? verifiedClaims.email : undefined;
    let isEmailVerified = verifiedClaims.email_verified === true || verifiedClaims.email_verified === 'true';

    // Optionally enrich profile fields from Google UserInfo if subject matches verified ID token
    if (accessToken && (!email || !avatarUrl)) {
      const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(8_000),
      });
      if (userRes.ok) {
        const userData = await userRes.json();
        if (userData.sub === verifiedSub) {
          email = email || userData.email;
          if (!isEmailVerified) {
            isEmailVerified = userData.email_verified === true || userData.email_verified === 'true';
          }
          firstName = userData.given_name || userData.name?.split(' ')[0] || firstName;
          lastName = userData.family_name || userData.name?.split(' ').slice(1).join(' ') || lastName;
          avatarUrl = avatarUrl || userData.picture;
        }
      }
    }

    return {
      provider: 'google',
      provider_user_id: verifiedSub,
      email,
      email_verified: isEmailVerified,
      first_name: firstName,
      last_name: lastName,
      avatar_url: avatarUrl,
    };
  }

  /**
   * GitHub OAuth verification.
   */
  private static async verifyGitHub(code: string): Promise<OAuthVerifiedProfile> {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: env.GITHUB_CALLBACK_URL,
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => '');
      console.warn(`[OAuthService] GitHub token exchange failed (HTTP ${tokenRes.status}):`, errBody.slice(0, 200));
      throw ApiError.unauthorized('GitHub token exchange failed', 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    if (tokenData.error) {
      console.warn('[OAuthService] GitHub authorization error:', tokenData.error);
      throw ApiError.unauthorized('GitHub authorization failed', 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const accessToken = tokenData.access_token;

    // Fetch User Profile
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'SentinelX-SOC-Platform',
      },
      signal: AbortSignal.timeout(8_000),
    });

    if (!userRes.ok) {
      throw ApiError.unauthorized('Failed to fetch GitHub user profile', 'OAUTH_PROFILE_FETCH_FAILED');
    }

    const userData = await userRes.json();

    // Fetch User Emails to find verified primary email
    let verifiedEmail: string | undefined = undefined;
    let isEmailVerified = false;

    try {
      const emailRes = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'User-Agent': 'SentinelX-SOC-Platform',
        },
        signal: AbortSignal.timeout(8_000),
      });

      if (emailRes.ok) {
        const emails: Array<{ email: string; primary: boolean; verified: boolean }> = await emailRes.json();
        const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
        if (primary) {
          verifiedEmail = primary.email;
          isEmailVerified = primary.verified === true;
        }
      }
    } catch {
      // Fallback to public email if email list fails
    }

    if (!verifiedEmail && userData.email) {
      verifiedEmail = userData.email;
      isEmailVerified = false; // Cannot certify without verified flag
    }

    const nameParts = (userData.name || userData.login || 'SecOps Analyst').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Analyst';
    const lastName = nameParts.slice(1).join(' ') || 'GitHub';

    return {
      provider: 'github',
      provider_user_id: String(userData.id),
      email: verifiedEmail,
      email_verified: isEmailVerified,
      first_name: firstName,
      last_name: lastName,
      avatar_url: userData.avatar_url,
    };
  }

  /**
   * Apple Sign In verification.
   */
  private static async verifyApple(
    code: string,
    expectedNonce?: string
  ): Promise<OAuthVerifiedProfile> {
    // Generate ES256 Client Secret JWT for Apple
    const now = Math.floor(Date.now() / 1000);
    const clientSecret = jwt.sign(
      {
        iss: env.APPLE_TEAM_ID,
        iat: now,
        exp: now + 86400 * 30, // 30 days
        aud: 'https://appleid.apple.com',
        sub: env.APPLE_CLIENT_ID,
      },
      env.APPLE_PRIVATE_KEY!,
      {
        algorithm: 'ES256',
        header: {
          kid: env.APPLE_KEY_ID,
          alg: 'ES256',
        },
      }
    );

    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.APPLE_CLIENT_ID!,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: env.APPLE_CALLBACK_URL,
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => '');
      console.warn(`[OAuthService] Apple token exchange failed (HTTP ${tokenRes.status}):`, errBody.slice(0, 200));
      throw ApiError.unauthorized('Apple token exchange failed', 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;

    // Cryptographically verify Apple ID token against Apple's JWKS
    const verifiedClaims = await verifyOidcIdToken({
      provider: 'apple',
      idToken,
      jwksUri: 'https://appleid.apple.com/auth/keys',
      expectedAudience: env.APPLE_CLIENT_ID!,
      expectedIssuer: 'https://appleid.apple.com',
      expectedNonce,
      allowHashedNonce: true,
    });

    const sub = typeof verifiedClaims.sub === 'string' ? verifiedClaims.sub : '';
    if (!sub) {
      throw ApiError.unauthorized('Invalid Apple identity token', 'OAUTH_TOKEN_INVALID');
    }

    // Critical: Apple email_verified can be boolean true or string "true" vs "false"
    const isEmailVerified = verifiedClaims.email_verified === true || verifiedClaims.email_verified === 'true';

    return {
      provider: 'apple',
      provider_user_id: sub,
      email: typeof verifiedClaims.email === 'string' ? verifiedClaims.email : undefined,
      email_verified: isEmailVerified,
      first_name: 'Apple',
      last_name: 'User',
    };
  }

  /**
   * Microsoft Entra ID (OIDC) verification.
   */
  private static async verifyMicrosoft(
    code: string,
    codeVerifier?: string,
    expectedNonce?: string
  ): Promise<OAuthVerifiedProfile> {
    const tenant = env.MICROSOFT_TENANT_ID || 'common';
    const bodyParams: Record<string, string> = {
      client_id: env.MICROSOFT_CLIENT_ID!,
      client_secret: env.MICROSOFT_CLIENT_SECRET!,
      code,
      redirect_uri: env.MICROSOFT_CALLBACK_URL,
      grant_type: 'authorization_code',
      scope: 'openid email profile User.Read',
    };
    if (codeVerifier) {
      bodyParams.code_verifier = codeVerifier;
    }

    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(bodyParams),
        signal: AbortSignal.timeout(8_000),
      }
    );

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => '');
      console.warn(`[OAuthService] Microsoft token exchange failed (HTTP ${tokenRes.status}):`, errBody.slice(0, 200));
      throw ApiError.unauthorized('Microsoft token exchange failed', 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;
    const accessToken = tokenData.access_token;

    const isMultiTenant = ['common', 'organizations', 'consumers'].includes(tenant.toLowerCase());
    const expectedIssuer = isMultiTenant
      ? (iss: string, payload: jwt.JwtPayload) => {
          const tid = typeof payload.tid === 'string' ? payload.tid : '';
          return Boolean(tid) && iss === `https://login.microsoftonline.com/${tid}/v2.0`;
        }
      : `https://login.microsoftonline.com/${tenant}/v2.0`;

    // Cryptographically verify Microsoft Entra ID token against Microsoft's JWKS
    const verifiedClaims = await verifyOidcIdToken({
      provider: 'microsoft',
      idToken,
      jwksUri: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/discovery/v2.0/keys`,
      expectedAudience: env.MICROSOFT_CLIENT_ID!,
      expectedIssuer,
      expectedNonce,
    });

    let sub = (typeof verifiedClaims.oid === 'string' && verifiedClaims.oid) || (typeof verifiedClaims.sub === 'string' ? verifiedClaims.sub : '');
    let email = (typeof verifiedClaims.email === 'string' && verifiedClaims.email) || (typeof verifiedClaims.preferred_username === 'string' ? verifiedClaims.preferred_username : undefined);
    let firstName = 'Entra';
    let lastName = 'Operator';
    // Only trust email_verified when explicitly asserted by Entra (or within a pinned single tenant with verified email claim)
    const explicitVerified = verifiedClaims.email_verified === true || verifiedClaims.xms_edov === true;
    let emailVerified = explicitVerified || (!isMultiTenant && typeof verifiedClaims.email === 'string' && verifiedClaims.email.length > 0);

    if (typeof verifiedClaims.name === 'string' && verifiedClaims.name.trim()) {
      const parts = verifiedClaims.name.trim().split(/\s+/);
      firstName = parts[0] || firstName;
      lastName = parts.slice(1).join(' ') || lastName;
    }

    if (accessToken && (!sub || !email)) {
      const meRes = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(8_000),
      });
      if (meRes.ok) {
        const me = await meRes.json();
        sub = sub || me.id;
        email = email || me.mail || me.userPrincipalName;
        if (me.givenName) firstName = me.givenName;
        if (me.surname) lastName = me.surname;
      }
    }

    if (!sub) {
      throw ApiError.unauthorized('Failed to resolve Microsoft Entra ID subject', 'OAUTH_PROFILE_FETCH_FAILED');
    }

    return {
      provider: 'microsoft',
      provider_user_id: sub,
      email,
      email_verified: emailVerified,
      first_name: firstName,
      last_name: lastName,
    };
  }

  /**
   * Process verified OAuth profile: authenticate existing user, link account, or register new user.
   */
  static async processOAuthCallback(
    profile: OAuthVerifiedProfile,
    ipAddress: string,
    userAgent?: string,
    rememberMe = true,
    previousRefreshToken?: string
  ): Promise<OAuthSessionResult> {
    if (mongoose.connection?.readyState !== 1) {
      throw ApiError.serviceUnavailable(
        'Security operations database is currently unavailable or connecting. Please retry shortly.',
        'DATABASE_UNAVAILABLE'
      );
    }

    const { provider, provider_user_id, email, email_verified, first_name, last_name, avatar_url } = profile;

    // 1. Check if user with this exact (provider, provider_user_id) pair already exists using $elemMatch
    let user = await User.findOne({
      oauth_providers: { $elemMatch: { provider, provider_user_id } },
    }).populate<{ role_id: IRole }>('role_id');

    let auditAction = 'AUTH_OAUTH_LOGIN_SUCCESS';

    if (user) {
      // User found by linked provider ID!
      if (user.status !== 'ACTIVE') {
        await recordAudit({
          actor: {
            user_id: user._id,
            username: user.username,
            role: (user.role_id as IRole)?.name,
            ip_address: ipAddress,
            user_agent: userAgent,
          },
          action: 'AUTH_ACCOUNT_DISABLED',
          target_resource: { collection_name: 'users', resource_id: user._id.toString() },
          status: 'FAILURE',
          metadata: { status: user.status, provider },
        });
        throw ApiError.unauthorized('User account is disabled or suspended', 'INVALID_CREDENTIALS');
      }

      // Update avatar if not present
      if (avatar_url && !user.profile.avatar_url) {
        user.profile.avatar_url = avatar_url;
        await user.save();
      }
    } else {
      // 2. Not found by provider ID. Check if existing user has matching verified email.
      if (email && email_verified) {
        const existingEmailUser = await User.findOne({
          email: email.toLowerCase().trim(),
        }).populate<{ role_id: IRole }>('role_id');

        if (existingEmailUser) {
          // Block silent email auto-linking for privileged ADMIN accounts
          const existingRole = existingEmailUser.role_id as IRole | null;
          if (existingRole?.name === 'ADMIN') {
            await recordAudit({
              actor: {
                user_id: existingEmailUser._id,
                username: existingEmailUser.username,
                role: existingRole.name,
                ip_address: ipAddress,
                user_agent: userAgent,
              },
              action: 'AUTH_OAUTH_ADMIN_AUTOLINK_BLOCKED',
              target_resource: { collection_name: 'users', resource_id: existingEmailUser._id.toString() },
              status: 'FAILURE',
              metadata: { provider, provider_user_id, email: email.toLowerCase().trim() },
            });
            throw ApiError.forbidden(
              'Automatic OAuth email linking is disabled for administrator accounts. Sign in with password and link your provider in session.',
              'OAUTH_ADMIN_AUTOLINK_PROHIBITED'
            );
          }

          // SAFE ACCOUNT LINKING: Verified provider email matches existing non-admin SentinelX user
          user = existingEmailUser;

          if (user.status !== 'ACTIVE') {
            throw ApiError.unauthorized('User account is disabled or suspended', 'INVALID_CREDENTIALS');
          }

          user.oauth_providers.push({
            provider,
            provider_user_id,
            email: email.toLowerCase().trim(),
            email_verified: true,
            avatar_url,
            linked_at: new Date(),
          });

          if (avatar_url && !user.profile.avatar_url) {
            user.profile.avatar_url = avatar_url;
          }

          await user.save();

          await recordAudit({
            actor: {
              user_id: user._id,
              username: user.username,
              role: (user.role_id as IRole)?.name,
              ip_address: ipAddress,
              user_agent: userAgent,
            },
            action: 'AUTH_OAUTH_ACCOUNT_LINKED',
            target_resource: { collection_name: 'users', resource_id: user._id.toString() },
            status: 'SUCCESS',
            metadata: {
              provider,
              provider_user_id,
              verified_email: email,
            },
          });

          auditAction = 'AUTH_OAUTH_LINK_LOGIN';
        }
      } else if (email && !email_verified) {
        // STRICT SECURITY RULE: Refuse to automatically link accounts on unverified emails!
        const existingEmailUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingEmailUser) {
          await recordAudit({
            actor: {
              username: email,
              ip_address: ipAddress,
              user_agent: userAgent,
            },
            action: 'AUTH_OAUTH_UNVERIFIED_EMAIL_REJECTED',
            target_resource: { collection_name: 'users', resource_id: existingEmailUser._id.toString() },
            status: 'FAILURE',
            metadata: {
              reason: 'Attempted to merge account with unverified provider email',
              provider,
              provider_user_id,
            },
          });
          throw ApiError.conflict(
            `An account with email '${email}' exists, but the ${provider} account email is unverified. Automatic account merging is prohibited for security.`,
            'OAUTH_UNVERIFIED_EMAIL_CONFLICT'
          );
        }
      }

      // 3. If still no user, register a new SentinelX user
      if (!user) {
        // Find default analyst role
        const defaultRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
        if (!defaultRole) {
          throw ApiError.internal('Default role SECURITY_ANALYST not configured in database');
        }

        // Generate clean, unique username
        const baseUsername = (
          (email ? email.split('@')[0] : `${provider}_${first_name}`)
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '')
            .slice(0, 20) || `analyst_${provider}`
        );

        let finalUsername = baseUsername;
        let suffix = 1;
        while (await User.exists({ username: finalUsername })) {
          finalUsername = `${baseUsername.slice(0, 16)}_${suffix++}`;
        }

        // Final safe email for account
        const accountEmail = (
          email ? email.toLowerCase().trim() : `${finalUsername}@${provider}.sentinelx.local`
        );

        // Enforce the same admin approval gate as password registration (status: PENDING_SETUP)
        const createdUserDoc = await User.create({
          username: finalUsername,
          email: accountEmail,
          role_id: defaultRole._id,
          status: 'PENDING_SETUP',
          profile: {
            first_name: first_name || 'SecOps',
            last_name: last_name || 'Analyst',
            title: 'Security Operations Analyst',
            department: 'Threat Defense',
            avatar_url: avatar_url || undefined,
          },
          security: {
            failed_login_attempts: 0,
            password_changed_at: new Date(),
          },
          oauth_providers: [
            {
              provider,
              provider_user_id,
              email: email ? email.toLowerCase().trim() : undefined,
              email_verified,
              avatar_url,
              linked_at: new Date(),
            },
          ],
        });

        await recordAudit({
          actor: {
            user_id: createdUserDoc._id,
            username: createdUserDoc.username,
            role: defaultRole.name,
            ip_address: ipAddress,
            user_agent: userAgent,
          },
          action: 'AUTH_OAUTH_SIGNUP_PENDING_APPROVAL',
          target_resource: { collection_name: 'users', resource_id: createdUserDoc._id.toString() },
          status: 'SUCCESS',
          metadata: {
            provider,
            provider_user_id,
            email: accountEmail,
            email_verified,
            status: 'PENDING_SETUP',
          },
        });

        throw ApiError.forbidden(
          'Account created via OAuth and is pending administrator approval before access is granted.',
          'ACCOUNT_PENDING_APPROVAL'
        );
      }
    }

    if (!user) {
      throw ApiError.internal('Failed to resolve or create user from OAuth identity');
    }

    const role = user.role_id as IRole;

    // If MFA is enabled on this account, require MFA verification even after OAuth
    if (user.mfa?.enabled) {
      const challenge = await MfaService.createLoginChallenge({
        userId: user._id.toString(),
        username: user.username,
        email: user.email,
        roleName: role?.name,
        rememberMe,
        authSource: 'oauth',
        oauthProvider: provider,
        ipAddress,
        userAgent,
      });

      return {
        mfaRequired: true,
        mfaToken: challenge.mfaToken,
        rememberMe,
        accessToken: '',
        refreshToken: '',
        expiresIn: challenge.expiresIn,
        user: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
          role: role.name,
          profile: {
            first_name: user.profile.first_name,
            last_name: user.profile.last_name,
            title: user.profile.title,
            department: user.profile.department,
            avatar_url: user.profile.avatar_url,
          },
        },
      };
    }

    // 4. Issue SentinelX Refresh Token, Session & Audit via AuthService
    return AuthService.issueSessionForUser(user, {
      rememberMe,
      authMethod: 'oauth',
      ipAddress,
      userAgent,
      previousRefreshToken,
      auditAction,
      auditMetadata: { provider, provider_user_id },
    });
  }
}
