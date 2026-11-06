import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { EnrollmentToken } from '../models/EnrollmentToken.js';
import { Agent } from '../models/Agent.js';
import { Endpoint } from '../models/Endpoint.js';
import { LogSource } from '../models/LogSource.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { generateAccessToken, hashToken } from '../utils/token.js';

let mongoServer: MongoMemoryServer;
let adminAccessToken: string;
let analystAccessToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Seed default roles and admin
  await runSeed('AdminSecurePass123!');

  // Log in as admin
  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'AdminSecurePass123!' });
  adminAccessToken = adminLogin.body.data.access_token;

  // Create real analyst user in database for RBAC verification
  const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
  const analystUser = new User({
    username: 'analyst1',
    email: 'analyst1@sentinelx.local',
    password_hash: 'mock_hash_for_test',
    role_id: analystRole!._id,
    status: 'ACTIVE',
    profile: {
      first_name: 'Security',
      last_name: 'Analyst',
    },
  });
  await analystUser.save();

  analystAccessToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: 'analyst1',
    email: 'analyst1@sentinelx.local',
    role: 'SECURITY_ANALYST',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Agent Enrollment & Registration Tests', () => {
  it('should allow admin to generate an enrollment token', async () => {
    const res = await request(app)
      .post('/api/v1/agents/tokens')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        description: 'Windows 11 fleet rollout token',
        expires_in_hours: 48,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.token.startsWith('set_')).toBe(true);
    expect(res.body.data.token_prefix).toBe('set_');
    expect(res.body.data.expires_at).toBeDefined();

    // Verify token hash is stored, NOT the plaintext token
    const tokenInDb = await EnrollmentToken.findOne({ token_prefix: 'set_' });
    expect(tokenInDb).toBeDefined();
    expect(tokenInDb?.token_hash).not.toBe(res.body.data.token);
    expect(tokenInDb?.token_hash).toHaveLength(64);
    expect(tokenInDb?.is_used).toBe(false);
  });

  it('should reject enrollment token creation by non-admin users', async () => {
    const res = await request(app)
      .post('/api/v1/agents/tokens')
      .set('Authorization', `Bearer ${analystAccessToken}`)
      .send({ description: 'Unauthorized attempt' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
  });

  it('should reject enrollment token creation by unauthenticated callers', async () => {
    const res = await request(app)
      .post('/api/v1/agents/tokens')
      .send({ description: 'Unauthenticated attempt' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('should register a new Windows agent with a valid enrollment token', async () => {
    // 1. Admin generates token
    const tokenRes = await request(app)
      .post('/api/v1/agents/tokens')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ description: 'Laptop Enrollment' });
    const enrollmentToken = tokenRes.body.data.token;

    // 2. Public registration handshake
    const registerRes = await request(app)
      .post('/api/v1/agents/register')
      .send({
        enrollment_token: enrollmentToken,
        hostname: 'WIN11-ENG-01',
        os_family: 'windows',
        os_details: {
          platform: 'Windows 11 Enterprise',
          release: '23H2',
          build: '22631.3880',
          arch: 'x64',
        },
        network_interfaces: [
          {
            interface_name: 'Ethernet',
            mac_address: '00:1A:2B:3C:4D:5E',
            ipv4: ['192.168.1.105'],
          },
        ],
        agent_version: '1.0.0',
      });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);
    expect(registerRes.body.data.agent_id.startsWith('agt_')).toBe(true);
    expect(registerRes.body.data.agent_api_key.startsWith('agk_live_')).toBe(true);
    expect(registerRes.body.data.heartbeat_interval_sec).toBe(30);

    const agentId = registerRes.body.data.agent_id;

    // 3. Verify Agent in database
    const agent = await Agent.findOne({ agent_id: agentId });
    expect(agent).toBeDefined();
    expect(agent?.status).toBe('ONLINE');
    expect(agent?.auth.key_prefix).toBe('agk_live_');
    expect(agent?.auth.api_key_hash).toHaveLength(64);

    // 4. Verify Endpoint provisioned
    const endpoint = await Endpoint.findOne({ hostname: 'WIN11-ENG-01' });
    expect(endpoint).toBeDefined();
    expect(endpoint?.os_family).toBe('windows');
    expect(endpoint?.active_agent_id?.toString()).toBe(agent?._id.toString());

    // 5. Verify default LogSource created
    const logSource = await LogSource.findOne({ agent_id: agent?._id });
    expect(logSource).toBeDefined();
    expect(logSource?.provider).toBe('Microsoft-Windows-Security-Auditing');
    expect(logSource?.channel).toBe('Security');

    // 6. Verify enrollment token consumed (single-use)
    const consumedToken = await EnrollmentToken.findOne({
      used_by_agent_id: agent?._id,
    });
    expect(consumedToken).toBeDefined();
    expect(consumedToken?.is_used).toBe(true);
    expect(consumedToken?.used_at).toBeDefined();
  });

  it('should reject reuse of an already used single-use enrollment token', async () => {
    // 1. Admin generates token
    const tokenRes = await request(app)
      .post('/api/v1/agents/tokens')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ description: 'Single-use test token' });
    const enrollmentToken = tokenRes.body.data.token;

    // 2. First registration succeeds
    const reg1 = await request(app)
      .post('/api/v1/agents/register')
      .send({
        enrollment_token: enrollmentToken,
        hostname: 'HOST-A',
        os_family: 'linux',
        os_details: { platform: 'Ubuntu 24.04 LTS', release: '6.8.0', arch: 'x64' },
      });
    expect(reg1.status).toBe(201);

    // 3. Second registration with SAME token fails
    const reg2 = await request(app)
      .post('/api/v1/agents/register')
      .send({
        enrollment_token: enrollmentToken,
        hostname: 'HOST-B',
        os_family: 'linux',
        os_details: { platform: 'Ubuntu 24.04 LTS', release: '6.8.0', arch: 'x64' },
      });
    expect(reg2.status).toBe(401);
    expect(reg2.body.error.code).toBe('ENROLLMENT_TOKEN_INVALID');
  });

  it('should reject expired enrollment tokens', async () => {
    // 1. Admin generates token
    const tokenRes = await request(app)
      .post('/api/v1/agents/tokens')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ description: 'Expired test token' });
    const enrollmentToken = tokenRes.body.data.token;

    // Manually expire THIS specific token in database
    const targetHash = hashToken(enrollmentToken);
    await EnrollmentToken.updateOne(
      { token_hash: targetHash },
      { $set: { expires_at: new Date(Date.now() - 3600 * 1000) } }
    );

    const reg = await request(app)
      .post('/api/v1/agents/register')
      .send({
        enrollment_token: enrollmentToken,
        hostname: 'HOST-EXPIRED',
        os_family: 'windows',
        os_details: { platform: 'Win11', release: '23H2', arch: 'x64' },
      });
    expect(reg.status).toBe(401);
    expect(reg.body.error.code).toBe('ENROLLMENT_TOKEN_INVALID');
  });
});
