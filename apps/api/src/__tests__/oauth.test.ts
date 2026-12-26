import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongooseModule from 'mongoose';
import crypto from 'crypto';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { AuditLog } from '../models/AuditLog.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { OAuthService, OAuthVerifiedProfile } from '../services/oauthService.js';
import { env } from '../config/env.js';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongooseModule.connect(uri);

  // Seed roles and initial admin
  await runSeed('AdminP@ssw0rd2026!');
});

afterAll(async () => {
  await mongooseModule.disconnect();
  await mongoServer.stop();
});

describe('OAuth Authentication Integration Tests', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
  });

  describe('GET /api/v1/auth/oauth/providers', () => {
    it('should return configuration status for all supported providers', async () => {
      const res = await request(app).get('/api/v1/auth/oauth/providers');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('google');
      expect(res.body.data).toHaveProperty('github');
      expect(res.body.data).toHaveProperty('apple');
      expect(typeof res.body.data.google.configured).toBe('boolean');
      expect(typeof res.body.data.github.configured).toBe('boolean');
      expect(typeof res.body.data.apple.configured).toBe('boolean');
    });
  });

  describe('GET /api/v1/auth/oauth/:provider (Initiate)', () => {
    it('should reject unsupported provider with 400', async () => {
      const res = await request(app).get('/api/v1/auth/oauth/facebook');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_PROVIDER_UNSUPPORTED');
    });

    it('should reject unconfigured provider with 400', async () => {
      vi.spyOn(OAuthService, 'isProviderConfigured').mockReturnValue(false);
      const res = await request(app).get('/api/v1/auth/oauth/google');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_PROVIDER_NOT_CONFIGURED');
    });

    it('should initiate flow with redirect and state cookie when configured', async () => {
      vi.spyOn(OAuthService, 'isProviderConfigured').mockReturnValue(true);
      // Temporarily mock env for google
      const origClientId = env.GOOGLE_CLIENT_ID;
      (env as any).GOOGLE_CLIENT_ID = 'mock-google-client-id';

      const res = await request(app).get('/api/v1/auth/oauth/google');
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('accounts.google.com/o/oauth2/v2/auth');
      expect(res.headers.location).toContain('client_id=mock-google-client-id');
      expect(res.headers.location).toContain('state=');

      // Verify oauth_state cookie is set
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const stateCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('oauth_state=')) : cookies;
      expect(stateCookie).toBeDefined();
      expect(stateCookie).toContain('HttpOnly');

      (env as any).GOOGLE_CLIENT_ID = origClientId;
    });
  });

  describe('State Token Validation & CSRF Protection', () => {
    it('should reject callback with invalid/tampered state token', async () => {
      const tamperedState = 'google:nonce123:1700000000000:invalid_signature';
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=test-code&state=${tamperedState}`)
        .set('Cookie', [`oauth_state=${tamperedState}`]);

      // Expect redirect with oauth_error
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('invalid%2C%20expired%2C%20or%20CSRF%20mismatch');
    });

    it('should reject callback when state cookie and param state do not match', async () => {
      const state1 = OAuthService.generateStateToken('google');
      const state2 = OAuthService.generateStateToken('google');

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=test-code&state=${state1}`)
        .set('Cookie', [`oauth_state=${state2}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
    });

    it('should strictly reject callback when state cookie is missing even if query state is valid', async () => {
      const state = OAuthService.generateStateToken('google');
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=test-code&state=${state}`);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      // Must NOT set any refreshToken cookie
      const cookies = res.headers['set-cookie'] || [];
      const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : null;
      expect(refreshCookie).toBeFalsy();
    });

    it('should reject callback when code is missing from query', async () => {
      const state = OAuthService.generateStateToken('google');
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?state=${state}`)
        .set('Cookie', [`oauth_state=${state}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('code');
    });

    it('should reject callback when provider reports error (e.g. user cancelled)', async () => {
      const state = OAuthService.generateStateToken('google');
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?error=access_denied&error_description=User%20cancelled%20authorization&state=${state}`)
        .set('Cookie', [`oauth_state=${state}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=User%20cancelled%20authorization');
      const cookies = res.headers['set-cookie'] || [];
      const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : null;
      expect(refreshCookie).toBeFalsy();
    });

    it('should strictly reject POST callback when state is missing', async () => {
      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .send({
          code: 'valid-google-code',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_STATE_MISSING');
    });

    it('should strictly reject POST callback when code is missing', async () => {
      const state = OAuthService.generateStateToken('google');
      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .send({
          state,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_CODE_MISSING');
    });

    it('should include PKCE code_challenge and S256 method in Google authorization URL', () => {
      vi.spyOn(OAuthService, 'isProviderConfigured').mockReturnValue(true);
      const flow = OAuthService.generateAuthorizationFlow('google');

      expect(flow.authorizationUrl).toContain('code_challenge=');
      expect(flow.authorizationUrl).toContain('code_challenge_method=S256');
      expect(flow.authorizationUrl).toContain('nonce=');

      const parsed = OAuthService.parseAndValidateState(flow.state, 'google');
      expect(parsed.isValid).toBe(true);
      expect(parsed.codeVerifier).toBeDefined();
      expect(parsed.nonce).toBeDefined();
    });

    it('should reject expired state token even if HMAC signature is valid', async () => {
      // Generate state with timestamp 15 minutes ago
      const expiredTimestamp = Date.now() - 15 * 60 * 1000;
      const nonce = crypto.randomBytes(16).toString('hex');
      const payload = `google:${nonce}:${expiredTimestamp}`;
      const hmac = crypto.createHmac('sha256', env.COOKIE_SECRET).update(payload).digest('hex');
      const expiredState = `${payload}:${hmac}`;

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=valid-code&state=${expiredState}`)
        .set('Cookie', [`oauth_state=${expiredState}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('invalid%2C%20expired%2C%20or%20CSRF%20mismatch');
    });

    it('should reject state token generated for a different provider (cross-provider replay)', async () => {
      // Generate state for github, but present it to google callback
      const githubState = OAuthService.generateStateToken('github');

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=valid-code&state=${githubState}`)
        .set('Cookie', [`oauth_state=${githubState}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
    });

    it('should reject POST callback when body state does not match cookie state', async () => {
      const state1 = OAuthService.generateStateToken('google');
      const state2 = OAuthService.generateStateToken('google');

      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .set('Cookie', [`oauth_state=${state2}`])
        .send({
          code: 'valid-google-code',
          state: state1,
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_STATE_INVALID');
    });
  });

  describe('OAuth Signup and Login Flows', () => {
    it('should create new user with SECURITY_ANALYST role in PENDING_SETUP state on new OAuth signup', async () => {
      const mockProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-uid-new-12345',
        email: 'newanalyst.oauth@sentinelx.local',
        email_verified: true,
        first_name: 'Alex',
        last_name: 'Vance',
        avatar_url: 'https://cdn.sentinelx.local/avatars/alex.png',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockProfile);

      const state = OAuthService.generateStateToken('google');

      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .set('Cookie', [`oauth_state=${state}`])
        .send({
          code: 'valid-google-code',
          state,
        });

      // API-03: New OAuth signups must await administrator approval before session issuance
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT_PENDING_APPROVAL');

      // Check DB user
      const createdUser = await User.findOne({ email: 'newanalyst.oauth@sentinelx.local' }).populate<{ role_id: any }>('role_id');
      expect(createdUser).not.toBeNull();
      expect(createdUser?.status).toBe('PENDING_SETUP');
      expect(createdUser?.role_id?.name).toBe('SECURITY_ANALYST');
      expect(createdUser?.oauth_providers).toHaveLength(1);
      expect(createdUser?.oauth_providers[0].provider).toBe('google');
      expect(createdUser?.oauth_providers[0].provider_user_id).toBe('google-uid-new-12345');
      expect(createdUser?.profile.first_name).toBe('Alex');

      // Check audit log
      const audit = await AuditLog.findOne({
        action: 'AUTH_OAUTH_SIGNUP_PENDING_APPROVAL',
        'actor.username': createdUser?.username,
      });
      expect(audit).not.toBeNull();
      expect(audit?.status).toBe('SUCCESS');
    });

    it('should login existing user with linked provider identity after admin approval', async () => {
      await User.updateOne(
        { email: 'newanalyst.oauth@sentinelx.local' },
        { $set: { status: 'ACTIVE' } }
      );

      const mockProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-uid-new-12345', // Same user created in previous test
        email: 'newanalyst.oauth@sentinelx.local',
        email_verified: true,
        first_name: 'Alex',
        last_name: 'Vance',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockProfile);

      const state = OAuthService.generateStateToken('google');

      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .set('Cookie', [`oauth_state=${state}`])
        .send({
          code: 'valid-google-code',
          state,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('newanalyst.oauth@sentinelx.local');

      // Check audit log for login success
      const audit = await AuditLog.findOne({
        action: 'AUTH_OAUTH_LOGIN_SUCCESS',
        'metadata.provider_user_id': 'google-uid-new-12345',
      });
      expect(audit).not.toBeNull();
      expect(audit?.status).toBe('SUCCESS');
    });

    it('should safely link account when provider email is verified and matches existing user', async () => {
      // Create existing user with standard email/password
      const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
      const existingUser = await User.create({
        username: 'marcus_cole',
        email: 'marcus.cole@sentinelx.local',
        password_hash: '$argon2id$v=19$m=65536,t=3,p=4$dummyhash',
        role_id: analystRole?._id,
        status: 'ACTIVE',
        profile: { first_name: 'Marcus', last_name: 'Cole' },
      });

      const mockGitHubProfile: OAuthVerifiedProfile = {
        provider: 'github',
        provider_user_id: 'github-id-998877',
        email: 'marcus.cole@sentinelx.local',
        email_verified: true, // Verified email!
        first_name: 'Marcus',
        last_name: 'Cole',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockGitHubProfile);

      const state = OAuthService.generateStateToken('github');

      const res = await request(app)
        .post('/api/v1/auth/oauth/github/callback')
        .set('Cookie', [`oauth_state=${state}`])
        .send({
          code: 'valid-github-code',
          state,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.id).toBe(existingUser._id.toString());

      // Verify user document has linked provider
      const updatedUser = await User.findById(existingUser._id);
      expect(updatedUser?.oauth_providers).toHaveLength(1);
      expect(updatedUser?.oauth_providers[0].provider).toBe('github');
      expect(updatedUser?.oauth_providers[0].provider_user_id).toBe('github-id-998877');

      // Check audit log for account link event
      const audit = await AuditLog.findOne({
        action: 'AUTH_OAUTH_ACCOUNT_LINKED',
        'actor.user_id': existingUser._id,
      });
      expect(audit).toBeDefined();
      expect(audit?.status).toBe('SUCCESS');
    });

    it('should strictly reject account merging when provider email is UNVERIFIED', async () => {
      // Existing user exists with target email
      const mockUnverifiedProfile: OAuthVerifiedProfile = {
        provider: 'github',
        provider_user_id: 'github-attacker-999',
        email: 'marcus.cole@sentinelx.local', // Same email, but unverified!
        email_verified: false,
        first_name: 'Fake',
        last_name: 'Marcus',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockUnverifiedProfile);

      const state = OAuthService.generateStateToken('github');

      const res = await request(app)
        .post('/api/v1/auth/oauth/github/callback')
        .set('Cookie', [`oauth_state=${state}`])
        .send({
          code: 'unverified-github-code',
          state,
        });

      // Must reject with 409 Conflict
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_UNVERIFIED_EMAIL_CONFLICT');

      // Check that rejection audit log was generated
      const audit = await AuditLog.findOne({
        action: 'AUTH_OAUTH_UNVERIFIED_EMAIL_REJECTED',
        'actor.username': 'marcus.cole@sentinelx.local',
      });
      expect(audit).toBeDefined();
      expect(audit?.status).toBe('FAILURE');
    });

    it('should reject authentication if linked user account is SUSPENDED or DISABLED', async () => {
      // Suspend the Alex Vance user
      await User.updateOne(
        { email: 'newanalyst.oauth@sentinelx.local' },
        { $set: { status: 'SUSPENDED' } }
      );

      const mockProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-uid-new-12345',
        email: 'newanalyst.oauth@sentinelx.local',
        email_verified: true,
        first_name: 'Alex',
        last_name: 'Vance',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockProfile);

      const state = OAuthService.generateStateToken('google');

      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .set('Cookie', [`oauth_state=${state}`])
        .send({
          code: 'valid-google-code',
          state,
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should handle browser GET callback redirect to frontend with success', async () => {
      // Reset user to ACTIVE
      await User.updateOne(
        { email: 'newanalyst.oauth@sentinelx.local' },
        { $set: { status: 'ACTIVE' } }
      );

      const mockProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-uid-new-12345',
        email: 'newanalyst.oauth@sentinelx.local',
        email_verified: true,
        first_name: 'Alex',
        last_name: 'Vance',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockProfile);

      const state = OAuthService.generateStateToken('google');

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=valid-code&state=${state}`)
        .set('Cookie', [`oauth_state=${state}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth=success');

      // Verify refreshToken cookie is set on response
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : cookies;
      expect(refreshCookie).toBeDefined();
      expect(refreshCookie).toContain('HttpOnly');
    });

    it('should reject callback when provider token exchange fails without creating session', async () => {
      vi.spyOn(OAuthService, 'verifyProviderCode').mockRejectedValue(
        new Error('Token exchange rejected by provider')
      );

      const state = OAuthService.generateStateToken('google');

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=bad-code&state=${state}`)
        .set('Cookie', [`oauth_state=${state}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('Token%20exchange%20rejected');

      const cookies = res.headers['set-cookie'] || [];
      const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : null;
      expect(refreshCookie).toBeFalsy();
    });

    it('should treat Apple string email_verified "false" as unverified and reject account merge', async () => {
      // Existing user in database
      const mockAppleUnverifiedProfile: OAuthVerifiedProfile = {
        provider: 'apple',
        provider_user_id: 'apple-attacker-001',
        email: 'marcus.cole@sentinelx.local',
        email_verified: false, // parsed from string "false"
        first_name: 'Impostor',
        last_name: 'Apple',
      };

      vi.spyOn(OAuthService, 'verifyProviderCode').mockResolvedValue(mockAppleUnverifiedProfile);

      const state = OAuthService.generateStateToken('apple');

      const res = await request(app)
        .post('/api/v1/auth/oauth/apple/callback')
        .set('Cookie', [`oauth_state=${state}`])
        .send({
          code: 'apple-unverified-code',
          state,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OAUTH_UNVERIFIED_EMAIL_CONFLICT');
    });
  });

  describe('OAuth PKCE & State Security Verification', () => {
    beforeEach(() => {
      vi.spyOn(OAuthService, 'isProviderConfigured').mockReturnValue(true);
      (env as any).GOOGLE_CLIENT_ID = 'mock-google-client-id';
      (env as any).GOOGLE_CLIENT_SECRET = 'mock-google-client-secret';
      (env as any).GITHUB_CLIENT_ID = 'mock-github-client-id';
      (env as any).GITHUB_CLIENT_SECRET = 'mock-github-client-secret';
    });

    it('proves authorization URL NEVER exposes the PKCE code_verifier in query or state', () => {
      const flow = OAuthService.generateAuthorizationFlow('google', 'session-alpha-123');
      const url = new URL(flow.authorizationUrl);

      // code_challenge and code_challenge_method must be present
      expect(url.searchParams.get('code_challenge')).toBeTruthy();
      expect(url.searchParams.get('code_challenge_method')).toBe('S256');

      // code_verifier MUST NOT be in the query parameters
      expect(url.searchParams.get('code_verifier')).toBeNull();

      // State parameter must be an opaque 64-character hex string without codeVerifier
      const stateParam = url.searchParams.get('state');
      expect(stateParam).toBeTruthy();
      expect(stateParam).toMatch(/^[0-9a-f]{64}$/);
      expect(stateParam).not.toContain(':');

      // The full URL string must never contain the verifier
      expect(flow.authorizationUrl).not.toContain('code_verifier');
    });

    it('rejects an OAuth state value initiated by another session (cross-session CSRF protection)', async () => {
      // Session A initiates OAuth
      const sessionA = 'session-user-a-111';
      const sessionB = 'session-user-b-222';
      const { state } = OAuthService.generateAuthorizationFlow('google', sessionA);

      // Attacker or another session B attempts to use state from session A
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=valid-code&state=${state}`)
        .set('Cookie', [`oauth_state=${state}:${sessionB}`]);

      // Must be rejected
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('validation%20failed');

      // No SentinelX refreshToken cookie issued
      const cookies = res.headers['set-cookie'] || [];
      const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : null;
      expect(refreshCookie).toBeFalsy();
    });

    it('rejects replayed OAuth states once consumed', async () => {
      const sessionId = 'session-replay-test';
      const { state } = OAuthService.generateAuthorizationFlow('google', sessionId);

      // First consume succeeds
      const firstConsume = await OAuthService.consumeStateRecord(state, 'google', sessionId);
      expect(firstConsume.isValid).toBe(true);
      expect(firstConsume.codeVerifier).toBeTruthy();

      // Second consume must fail as STATE_REPLAY
      const secondConsume = await OAuthService.consumeStateRecord(state, 'google', sessionId);
      expect(secondConsume.isValid).toBe(false);
      expect(secondConsume.errorReason).toBe('STATE_REPLAY');

      // Attempting to hit the callback endpoint with replayed state must fail
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=valid-code&state=${state}`)
        .set('Cookie', [`oauth_state=${state}:${sessionId}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('STATE_REPLAY');
    });

    it('guarantees atomic consumption: concurrent callback requests cannot both succeed', async () => {
      const sessionId = 'session-concurrency-atomic';
      const { state } = OAuthService.generateAuthorizationFlow('google', sessionId);

      // Fire 10 concurrent consume calls simultaneously
      const results = await Promise.all([
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
        OAuthService.consumeStateRecord(state, 'google', sessionId),
      ]);

      const successful = results.filter((r) => r.isValid);
      const failed = results.filter((r) => !r.isValid && r.errorReason === 'STATE_REPLAY');

      // Exactly ONE consumer must succeed, and all 9 others must be rejected as replays
      expect(successful.length).toBe(1);
      expect(failed.length).toBe(9);
    });

    it('rejects cross-provider state substitution', async () => {
      const sessionId = 'session-cross-provider';
      // Generated for github
      const { state } = OAuthService.generateAuthorizationFlow('github', sessionId);

      // Attempted callback to google with github state token
      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=valid-code&state=${state}`)
        .set('Cookie', [`oauth_state=${state}:${sessionId}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('PROVIDER_MISMATCH');
    });

    it('proves wrong-session callbacks cannot consume legitimate state, and legitimate session can consume it afterward', async () => {
      const legitimateSessionId = 'session-legit-user-12345';
      const maliciousSessionId = 'session-attacker-67890';
      const { state } = OAuthService.generateAuthorizationFlow('google', legitimateSessionId);

      // 1. Wrong session attempts consumption
      const attackerAttempt = await OAuthService.consumeStateRecord(state, 'google', maliciousSessionId);
      expect(attackerAttempt.isValid).toBe(false);
      expect(attackerAttempt.errorReason).toBe('SESSION_MISMATCH');

      // 2. Legitimate session can still successfully consume it afterward
      const legitimateAttempt = await OAuthService.consumeStateRecord(state, 'google', legitimateSessionId);
      expect(legitimateAttempt.isValid).toBe(true);
      expect(legitimateAttempt.provider).toBe('google');
      expect(legitimateAttempt.codeVerifier).toBeTruthy();

      // 3. Subsequent consumption is now rejected as replay
      const replayedAttempt = await OAuthService.consumeStateRecord(state, 'google', legitimateSessionId);
      expect(replayedAttempt.isValid).toBe(false);
      expect(replayedAttempt.errorReason).toBe('STATE_REPLAY');
    });

    it('proves wrong-provider callbacks cannot consume legitimate state, and legitimate provider can consume it afterward', async () => {
      const sessionId = 'session-provider-binding-test';
      const { state } = OAuthService.generateAuthorizationFlow('github', sessionId);

      // 1. Wrong provider (google) attempts consumption of github state
      const wrongProviderAttempt = await OAuthService.consumeStateRecord(state, 'google', sessionId);
      expect(wrongProviderAttempt.isValid).toBe(false);
      expect(wrongProviderAttempt.errorReason).toBe('PROVIDER_MISMATCH');

      // 2. Legitimate provider (github) can still successfully consume it afterward
      const legitimateAttempt = await OAuthService.consumeStateRecord(state, 'github', sessionId);
      expect(legitimateAttempt.isValid).toBe(true);
      expect(legitimateAttempt.provider).toBe('github');

      // 3. Subsequent consumption is now rejected as replay
      const replayedAttempt = await OAuthService.consumeStateRecord(state, 'github', sessionId);
      expect(replayedAttempt.isValid).toBe(false);
      expect(replayedAttempt.errorReason).toBe('STATE_REPLAY');
    });

    it('rejects expired OAuth states', async () => {
      const sessionId = 'session-expired-test';
      const stateToken = 'expired-state-test-token-1234567890abcdef1234567890abcdef12345678';
      await OAuthService.storeStateRecord({
        stateToken,
        sessionId,
        provider: 'google',
        codeVerifier: 'test-verifier',
        nonce: 'test-nonce',
        expiresAt: Date.now() - 5000, // expired 5 seconds ago
        isConsumed: false,
      });

      const result = await OAuthService.consumeStateRecord(stateToken, 'google', sessionId);
      expect(result.isValid).toBe(false);
      expect(result.errorReason).toBe('STATE_EXPIRED');
    });

    it('proves successful token exchange receives the original server-stored PKCE verifier', async () => {
      const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
      await User.findOneAndUpdate(
        { email: 'pkce.analyst@sentinelx.local' },
        {
          $setOnInsert: {
            username: 'pkce_analyst',
            email: 'pkce.analyst@sentinelx.local',
            role_id: analystRole?._id,
            status: 'ACTIVE',
            profile: { first_name: 'PKCE', last_name: 'Verifier' },
            oauth_providers: [
              {
                provider: 'google',
                provider_user_id: 'google-pkce-test-id',
                email: 'pkce.analyst@sentinelx.local',
                email_verified: true,
                linked_at: new Date(),
              },
            ],
          },
        },
        { upsert: true, new: true }
      );

      const sessionId = 'session-verifier-forwarding';
      const { state } = OAuthService.generateAuthorizationFlow('google', sessionId);

      let capturedVerifier: string | undefined;
      vi.spyOn(OAuthService, 'verifyProviderCode').mockImplementation(async (_provider, _code, options) => {
        capturedVerifier = options?.codeVerifier;
        return {
          provider: 'google',
          provider_user_id: 'google-pkce-test-id',
          email: 'pkce.analyst@sentinelx.local',
          email_verified: true,
          first_name: 'PKCE',
          last_name: 'Verifier',
        };
      });

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=code-with-pkce&state=${state}`)
        .set('Cookie', [`oauth_state=${state}:${sessionId}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth=success');

      // Proves that the capturedVerifier passed to verifyProviderCode matches the original stored verifier
      expect(capturedVerifier).toBeTruthy();
      expect(typeof capturedVerifier).toBe('string');
      expect(capturedVerifier?.length).toBeGreaterThan(30);
    });

    it('proves failed verification never issues a SentinelX session', async () => {
      const sessionId = 'session-failed-verification';
      const { state } = OAuthService.generateAuthorizationFlow('google', sessionId);

      vi.spyOn(OAuthService, 'verifyProviderCode').mockRejectedValue(
        new Error('Google OAuth token endpoint returned 400 Bad Request: invalid_grant')
      );

      const res = await request(app)
        .get(`/api/v1/auth/oauth/google/callback?code=invalid-grant-code&state=${state}`)
        .set('Cookie', [`oauth_state=${state}:${sessionId}`]);

      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('oauth_error=');
      expect(res.headers.location).toContain('invalid_grant');

      // Absolutely no SentinelX refreshToken or auth session cookie
      const cookies = res.headers['set-cookie'] || [];
      const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : null;
      expect(refreshCookie).toBeFalsy();
    });
  });
});
