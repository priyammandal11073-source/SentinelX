import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { updateAdminCredentials } from '../scripts/updateAdmin.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { AuditLog } from '../models/AuditLog.js';
import { verifyPassword } from '../utils/password.js';
import { env } from '../config/env.js';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Custom Administrator Credentials & Update Workflow', () => {
  const customUser = 'custom_admin_fixture';
  const customEmail = 'custom_admin_fixture@sentinelx.local';
  const customPassword = 'CustomAdminPass#2026';

  it('1. should seed initial administrator with custom credentials', async () => {
    // Run seed with custom credentials
    const result = await runSeed(customPassword, customUser, customEmail);
    expect(result.rolesSeeded).toBe(4);
    expect(result.adminCreated).toBe(true);

    const admin = await User.findOne({ username: customUser }).select('+password_hash');
    expect(admin).not.toBeNull();
    expect(admin!.email).toBe(customEmail);
    expect(admin!.status).toBe('ACTIVE');

    // Password must be hashed with Argon2id, never plaintext
    expect(admin!.password_hash).toBeDefined();
    expect(admin!.password_hash.startsWith('$argon2id$')).toBe(true);
    expect(admin!.password_hash).not.toBe(customPassword);

    const isValid = await verifyPassword(admin!.password_hash, customPassword);
    expect(isValid).toBe(true);
  });

  it('2. should prevent duplicate administrator and preserve password on re-seed', async () => {
    const adminBefore = await User.findOne({ username: customUser }).select('+password_hash');
    const countBefore = await User.countDocuments();

    // Re-run seed with different password for the same custom admin
    const reseedResult = await runSeed('DifferentPassword123!', customUser, customEmail);
    expect(reseedResult.adminCreated).toBe(false);

    const countAfter = await User.countDocuments();
    expect(countAfter).toBe(countBefore);

    const adminAfter = await User.findOne({ username: customUser }).select('+password_hash');
    expect(adminAfter!.password_hash).toBe(adminBefore!.password_hash);
  });

  it('3. should authenticate with the new username', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: customUser,
        password: customPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.username).toBe(customUser);
    expect(res.body.data.user.email).toBe(customEmail);
    expect(res.body.data.user.role).toBe('ADMIN');
    expect(res.body.data.access_token).toBeDefined();
  });

  it('4. should authenticate with the new email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: customEmail,
        password: customPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.username).toBe(customUser);
    expect(res.body.data.user.role).toBe('ADMIN');
  });

  it('5. should reject login with incorrect password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: customUser,
        password: 'WrongPassword999!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('6. should update existing administrator credentials explicitly and preserve ADMIN role', async () => {
    const updatedUser = 'secops_updated_fixture';
    const updatedEmail = 'secops_updated_fixture@sentinelx.local';
    const updatedPassword = 'NewSecret#2026!';

    const adminRole = await Role.findOne({ name: 'ADMIN' });
    const adminCountBefore = await User.countDocuments({ role_id: adminRole!._id });

    const updateResult = await updateAdminCredentials({
      username: updatedUser,
      email: updatedEmail,
      password: updatedPassword,
      skipConfirm: true,
    });

    expect(updateResult.success).toBe(true);
    expect(updateResult.username).toBe(updatedUser);
    expect(updateResult.email).toBe(updatedEmail);

    // Ensure total admin count did not increase (no duplicates)
    const admins = await User.find({ role_id: adminRole!._id }).select('+password_hash');
    expect(admins).toHaveLength(adminCountBefore);

    const updatedAdmin = admins.find((a) => a.username === updatedUser)!;
    expect(updatedAdmin).toBeDefined();
    expect(updatedAdmin.username).toBe(updatedUser);
    expect(updatedAdmin.email).toBe(updatedEmail);
    expect(await verifyPassword(updatedAdmin.password_hash, updatedPassword)).toBe(true);

    // Old password must fail
    expect(await verifyPassword(updatedAdmin.password_hash, customPassword)).toBe(false);

    // New login succeeds
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: updatedUser,
        password: updatedPassword,
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('ADMIN');

    // Verify audit log record
    const auditRecord = await AuditLog.findOne({ action: 'ADMIN_CREDENTIALS_UPDATED' });
    expect(auditRecord).not.toBeNull();
    expect(auditRecord!.actor.username).toBe('admin');
    expect(auditRecord!.metadata?.new_username).toBe(updatedUser);
    expect(auditRecord!.metadata?.new_email).toBe(updatedEmail);
    // Verify no password leaked into audit metadata
    expect(JSON.stringify(auditRecord)).not.toContain(updatedPassword);
  });

  it('7. should update credentials using --from-env behavior', async () => {
    const previousPassword = env.ADMIN_INITIAL_PASSWORD;
    const testEnvPassword = previousPassword || 'EnvSeededAdminP@ss2026!';
    (env as any).ADMIN_INITIAL_PASSWORD = testEnvPassword;

    try {
      const envUser = env.ADMIN_INITIAL_USERNAME.toLowerCase().trim();
      const envEmail = env.ADMIN_INITIAL_EMAIL.toLowerCase().trim();
      // Remove any separate seeded env admin so --from-env can rename the primary admin cleanly
      await User.deleteMany({
        $or: [{ username: envUser }, { email: envEmail }],
        username: { $ne: 'secops_updated_fixture' },
      });

      const updateResult = await updateAdminCredentials({
        fromEnv: true,
        skipConfirm: true,
      });

      expect(updateResult.success).toBe(true);
      expect(updateResult.username).toBe(envUser);
      expect(updateResult.email).toBe(envEmail);

      const admin = await User.findOne({ username: envUser }).select('+password_hash');
      expect(admin).not.toBeNull();
      expect(await verifyPassword(admin!.password_hash, testEnvPassword)).toBe(true);
    } finally {
      (env as any).ADMIN_INITIAL_PASSWORD = previousPassword;
    }
  });
});
