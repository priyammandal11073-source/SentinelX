import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app, startServer } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { OAuthService, OAuthVerifiedProfile } from '../services/oauthService.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';

describe('Database Initialization & Readiness Regression Tests', () => {
  let mongoServer: MongoMemoryServer | null = null;

  describe('Pre-connection state (requests before database initialization)', () => {
    beforeAll(async () => {
      // Ensure database is completely disconnected
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    });

    it('should report NOT_READY (503) on readiness check before database connects', async () => {
      expect(mongoose.connection.readyState).not.toBe(1);

      const res = await request(app).get('/api/v1/health/ready');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe('NOT_READY');
      expect(res.body.reason).toBe('Database not connected');
    });

    it('should report DEGRADED (503) on general health check before database connects', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(503);
      expect(res.body.data.status).toBe('DEGRADED');
      expect(res.body.data.components.database.status).toBe('DISCONNECTED');
    });

    it('should allow liveness check (200 ALIVE) even before database connects', async () => {
      const res = await request(app).get('/api/v1/health/live');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('ALIVE');
    });

    it('should return 503 DATABASE_UNAVAILABLE for POST /api/v1/auth/login before database connects', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'Password123!' });

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(['DATABASE_UNAVAILABLE', 'DATABASE_DISCONNECTED']).toContain(res.body.error.code);
      // Verify raw Mongoose bufferCommands error is not returned to client
      expect(res.body.error.message).not.toContain('bufferCommands');
      expect(res.body.error.message).not.toContain('users.findOne');
    });

    it('should return 503 DATABASE_UNAVAILABLE for POST /api/v1/auth/oauth/google/callback before database connects', async () => {
      const res = await request(app)
        .post('/api/v1/auth/oauth/google/callback')
        .send({ code: 'mock-code', state: 'mock-state' });

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
      expect(res.body.error.message).not.toContain('bufferCommands');
    });

    it('should safely redirect without leaking driver error for GET /api/v1/auth/oauth/google/callback before database connects', async () => {
      const res = await request(app)
        .get('/api/v1/auth/oauth/google/callback')
        .query({ code: 'mock-code', state: 'mock-state' });

      // If intercepted by middleware, it returns 503 JSON; if reached controller, it redirects with safe error
      if (res.status === 503) {
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('DATABASE_UNAVAILABLE');
      } else {
        expect(res.status).toBe(302);
        const redirectUrl = res.headers.location;
        expect(redirectUrl).toContain('oauth_error=');
        expect(redirectUrl).not.toContain('bufferCommands');
        expect(redirectUrl).not.toContain('users.findOne');
      }
    });

    it('should throw ApiError (503) from OAuthService.processOAuthCallback when database is not connected', async () => {
      const verifiedProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-sub-12345',
        email: 'analyst@sentinelx.local',
        email_verified: true,
        first_name: 'SecOps',
        last_name: 'Analyst',
      };

      await expect(
        OAuthService.processOAuthCallback(verifiedProfile, '127.0.0.1', 'Mozilla/5.0')
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'DATABASE_UNAVAILABLE',
      });
    });
  });

  describe('Post-connection state (normal OAuth authentication after initialization)', () => {
    beforeAll(async () => {
      mongoServer = await MongoMemoryServer.create();
      const uri = mongoServer.getUri();
      await mongoose.connect(uri);

      // Verify connection readyState is 1
      expect(mongoose.connection.readyState).toBe(1);

      // Seed roles and initial admin
      await runSeed('AdminP@ssw0rd2026!');
    });

    afterAll(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      if (mongoServer) {
        await mongoServer.stop();
      }
    });

    it('should report READY (200) on readiness probe after database connects', async () => {
      const res = await request(app).get('/api/v1/health/ready');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('READY');
    });

    it('should report HEALTHY (200) on health probe after database connects', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('HEALTHY');
      expect(res.body.data.components.database.status).toBe('CONNECTED');
    });

    it('should create Google OAuth user in PENDING_SETUP state awaiting admin approval once database is ready', async () => {
      const googleProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-new-user-99999',
        email: 'google_test_user@sentinelx.local',
        email_verified: true,
        first_name: 'Google',
        last_name: 'Tester',
        avatar_url: 'https://lh3.googleusercontent.com/a/test-avatar',
      };

      // API-03: New OAuth signups must require admin approval before session issuance
      await expect(
        OAuthService.processOAuthCallback(googleProfile, '10.0.0.1', 'Vitest/1.0')
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'ACCOUNT_PENDING_APPROVAL',
      });

      // Verify user was persisted in MongoDB with least-privilege role and PENDING_SETUP status
      const createdUser = await User.findOne({ email: 'google_test_user@sentinelx.local' }).populate<{ role_id: any }>('role_id');
      expect(createdUser).not.toBeNull();
      expect(createdUser?.status).toBe('PENDING_SETUP');
      expect(createdUser?.oauth_providers).toHaveLength(1);
      expect(createdUser?.oauth_providers[0].provider).toBe('google');
      expect(createdUser?.oauth_providers[0].provider_user_id).toBe('google-new-user-99999');
      expect(createdUser?.role_id.name).toBe('SECURITY_ANALYST');

      // Once approved by an administrator, OAuth login succeeds and issues session tokens
      await User.updateOne({ _id: createdUser!._id }, { $set: { status: 'ACTIVE' } });
      const session = await OAuthService.processOAuthCallback(
        googleProfile,
        '10.0.0.1',
        'Vitest/1.0'
      );
      expect(session).toBeDefined();
      expect(session.accessToken).toBeDefined();
      expect(session.refreshToken).toBeDefined();
      expect(session.user.email).toBe('google_test_user@sentinelx.local');
      expect(session.user.role).toBe('SECURITY_ANALYST');
    });

    it('should safely link Google OAuth account to existing user with matching verified email', async () => {
      // Find analyst role
      const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
      expect(analystRole).not.toBeNull();

      // Create an existing user
      await User.create({
        username: 'existing_analyst',
        email: 'existing_analyst@sentinelx.local',
        role_id: analystRole!._id,
        status: 'ACTIVE',
        profile: {
          first_name: 'Existing',
          last_name: 'Analyst',
        },
        security: {
          failed_login_attempts: 0,
          password_changed_at: new Date(),
        },
      });

      // Now authenticate via Google with matching verified email
      const googleProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-sub-linked-777',
        email: 'existing_analyst@sentinelx.local',
        email_verified: true,
        first_name: 'Existing',
        last_name: 'Analyst',
      };

      const session = await OAuthService.processOAuthCallback(
        googleProfile,
        '10.0.0.2',
        'Vitest/1.0'
      );

      expect(session.user.username).toBe('existing_analyst');
      expect(session.user.email).toBe('existing_analyst@sentinelx.local');

      // Verify user document has linked provider
      const updatedUser = await User.findOne({ username: 'existing_analyst' });
      expect(updatedUser?.oauth_providers).toHaveLength(1);
      expect(updatedUser?.oauth_providers[0].provider).toBe('google');
      expect(updatedUser?.oauth_providers[0].provider_user_id).toBe('google-sub-linked-777');
    });

    it('should reject automatic account linking when provider email is unverified', async () => {
      const unverifiedGoogleProfile: OAuthVerifiedProfile = {
        provider: 'google',
        provider_user_id: 'google-attacker-sub',
        email: 'existing_analyst@sentinelx.local',
        email_verified: false, // Unverified!
        first_name: 'Attacker',
        last_name: 'Impersonator',
      };

      await expect(
        OAuthService.processOAuthCallback(unverifiedGoogleProfile, '10.0.0.3', 'Vitest/1.0')
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'OAUTH_UNVERIFIED_EMAIL_CONFLICT',
      });
    });
  });

  describe('Mid-flight disconnection handling', () => {
    let midFlightMongoServer: MongoMemoryServer;

    beforeAll(async () => {
      midFlightMongoServer = await MongoMemoryServer.create();
      await mongoose.connect(midFlightMongoServer.getUri());
      await runSeed('AdminP@ssw0rd2026!');
    });

    afterAll(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      await midFlightMongoServer.stop();
    });

    it('should return 503 SERVICE_UNAVAILABLE if database connection drops mid-flight', async () => {
      expect(mongoose.connection.readyState).toBe(1);

      // Force disconnect to simulate database drop
      await mongoose.disconnect();
      expect(mongoose.connection.readyState).not.toBe(1);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'AdminP@ssw0rd2026!' });

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(['DATABASE_UNAVAILABLE', 'DATABASE_DISCONNECTED']).toContain(res.body.error.code);
    });
  });
});
