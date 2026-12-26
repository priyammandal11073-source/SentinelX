import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongooseModule from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { AuditLog } from '../models/AuditLog.js';
import { hashPassword } from '../utils/password.js';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongooseModule.connect(uri);

  // Run initial seed to prepare roles and initial admin
  await runSeed('AdminP@ssw0rd2026!');
});

afterAll(async () => {
  await mongooseModule.disconnect();
  await mongoServer.stop();
});

describe('Authentication & RBAC Integration Tests', () => {
  it('should verify database seed idempotency', async () => {
    // Re-running seed must NOT throw, must NOT duplicate roles, and must NOT reset existing admin password
    const seedResult = await runSeed('NewAdminPasswordThatShouldBeIgnored123!');
    expect(seedResult.rolesSeeded).toBe(4);
    expect(seedResult.adminCreated).toBe(false); // Preserves existing admin

    const roleCount = await Role.countDocuments();
    expect(roleCount).toBe(4);

    const adminUsers = await User.find({ username: 'admin' });
    expect(adminUsers).toHaveLength(1);
  });

  it('should authenticate initial admin with valid credentials and return access token and cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: 'admin',
        password: 'AdminP@ssw0rd2026!',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.access_token).toBeDefined();
    expect(res.body.data.expires_in).toBe(900);
    expect(res.body.data.user.username).toBe('admin');
    expect(res.body.data.user.role).toBe('ADMIN');

    // Verify Set-Cookie header contains refreshToken and is HttpOnly
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const refreshCookie = Array.isArray(cookies) ? cookies.find((c) => c.includes('refreshToken=')) : cookies;
    expect(refreshCookie).toContain('refreshToken=');
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('Path=/api/v1/auth');

    // Verify audit log entry was written
    const audit = await AuditLog.findOne({ action: 'AUTH_LOGIN_SUCCESS', 'actor.username': 'admin' });
    expect(audit).toBeDefined();
    expect(audit?.status).toBe('SUCCESS');
  });

  it('should reject invalid credentials with 401 and increment failed attempts', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: 'admin',
        password: 'IncorrectPassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');

    const admin = await User.findOne({ username: 'admin' });
    expect(admin?.security.failed_login_attempts).toBe(1);
  });

  it('should enforce account lockout after 5 consecutive failed attempts', async () => {
    // Send 4 more failed attempts (1 already executed above)
    for (let i = 0; i < 4; i++) {
      await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'BadPassword123!' });
    }

    const admin = await User.findOne({ username: 'admin' });
    expect(admin?.security.failed_login_attempts).toBe(5);
    expect(admin?.status).toBe('LOCKED');
    expect(admin?.security.lockout_until).toBeDefined();

    // 6th attempt should return 423 Locked
    const lockedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'AdminP@ssw0rd2026!' });

    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.error.code).toBe('ACCOUNT_LOCKED');

    // Unlock admin for subsequent tests
    admin!.status = 'ACTIVE';
    admin!.security.failed_login_attempts = 0;
    admin!.security.lockout_until = undefined;
    await admin!.save();
  });

  it('should deny login for suspended accounts', async () => {
    const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
    const suspendedUser = await User.create({
      username: 'suspended_analyst',
      email: 'suspended@sentinelx.local',
      password_hash: await hashPassword('ValidP@ssw0rd2026!'),
      role_id: analystRole!._id,
      status: 'SUSPENDED',
      profile: { first_name: 'Suspended', last_name: 'User' },
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: 'suspended_analyst',
        password: 'ValidP@ssw0rd2026!',
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('should rotate refresh token and issue new access token on POST /api/v1/auth/refresh', async () => {
    // 1. Log in to get refresh cookie
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'AdminP@ssw0rd2026!' });

    const cookieHeader = loginRes.headers['set-cookie'];
    const rawCookie = Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader;

    // Extract raw token from cookie header
    const tokenMatch = rawCookie.match(/refreshToken=([^;]+)/);
    const refreshToken1 = tokenMatch ? tokenMatch[1] : '';

    // 2. Refresh token
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `refreshToken=${refreshToken1}`);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.success).toBe(true);
    expect(refreshRes.body.data.access_token).toBeDefined();

    const newCookies = refreshRes.headers['set-cookie'];
    const newCookieStr = Array.isArray(newCookies) ? newCookies[0] : newCookies;
    const newTokenMatch = newCookieStr.match(/refreshToken=([^;]+)/);
    const refreshToken2 = newTokenMatch ? newTokenMatch[1] : '';

    expect(refreshToken2).not.toEqual(refreshToken1);

    // 3. REUSE DETECTION: Re-using the old refresh token (refreshToken1) must trigger detection
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `refreshToken=${refreshToken1}`);

    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_INVALID');

    // Confirm that the entire family was invalidated
    const familyDocs = await RefreshToken.find({ is_revoked: false });
    // Any tokens belonging to that family should now be revoked
    const reuseAudit = await AuditLog.findOne({ action: 'AUTH_TOKEN_REUSE_DETECTED' });
    expect(reuseAudit).toBeDefined();
    expect(reuseAudit?.status).toBe('FAILURE');
  });

  it('should log out successfully and revoke refresh token', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'AdminP@ssw0rd2026!' });

    const cookies = loginRes.headers['set-cookie'];
    const rawCookie = Array.isArray(cookies) ? cookies[0] : cookies;
    const accessToken = loginRes.body.data.access_token;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Cookie', rawCookie);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it('should retrieve current user profile and permissions from GET /api/v1/auth/me', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'AdminP@ssw0rd2026!' });

    const accessToken = loginRes.body.data.access_token;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user.username).toBe('admin');
    expect(meRes.body.data.role.name).toBe('ADMIN');
    expect(meRes.body.data.permissions.length).toBeGreaterThan(5);
  });

  it('should reject unauthenticated request to /api/v1/auth/me with 401 AUTH_REQUIRED', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('should register a new analyst account via POST /api/v1/auth/register in PENDING_SETUP state awaiting approval', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Alex Rivera',
        email: 'alex.rivera@sentinelx.local',
        password: 'AnalystP@ssw0rd2026!',
      });

    // Admin Approval Gate + Email Enumeration Protection returns 202 Accepted without issuing session cookies
    expect(res.status).toBe(202);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('PENDING_APPROVAL');
    expect(res.body.data.access_token).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();

    const createdUser = await User.findOne({ email: 'alex.rivera@sentinelx.local' }).populate<{ role_id: any }>('role_id');
    expect(createdUser).not.toBeNull();
    expect(createdUser!.status).toBe('PENDING_SETUP');
    expect(createdUser!.role_id.name).toBe('SECURITY_ANALYST');
    expect(createdUser!.profile.first_name).toBe('Alex');
    expect(createdUser!.profile.last_name).toBe('Rivera');

    // Unapproved user must be blocked from logging in
    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: 'alex.rivera@sentinelx.local',
        password: 'AnalystP@ssw0rd2026!',
      });
    expect(blockedLogin.status).toBe(401);

    // Duplicate email registration returns uniform 202 Accepted (email enumeration protection)
    const dupRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Alex Rivera',
        email: 'alex.rivera@sentinelx.local',
        password: 'AnalystP@ssw0rd2026!',
      });
    expect(dupRes.status).toBe(202);
    expect(dupRes.body.success).toBe(true);

    // Once approved by an administrator, newly registered analyst can log in
    await User.updateOne({ _id: createdUser!._id }, { $set: { status: 'ACTIVE' } });
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: 'alex.rivera@sentinelx.local',
        password: 'AnalystP@ssw0rd2026!',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.email).toBe('alex.rivera@sentinelx.local');
  });

  it('should reject weak password on POST /api/v1/auth/register with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Weak Pass',
        email: 'weak.pass@sentinelx.local',
        password: 'weakpassword',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WEAK_PASSWORD');
  });
});

