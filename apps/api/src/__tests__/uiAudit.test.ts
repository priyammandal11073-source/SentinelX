import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

import { registerAllModels, User, Role } from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { uiAuditRouter } from '../routes/uiAudit.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { getReportsDir } from '../services/uiAuditService.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;

let adminUser: any;
let analystUser: any;
let managerUser: any;

let adminToken: string;
let analystToken: string;
let managerToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  registerAllModels();

  app = express();
  app.use(express.json());
  app.use('/api/v1/ui-audit', uiAuditRouter);
  app.use(errorHandler);

  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Universal administrative access',
    is_system_role: true,
    permissions: [{ module: 'admin', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  const managerRole = await Role.create({
    name: 'SOC_MANAGER',
    display_name: 'SOC Manager',
    description: 'Operational security oversight',
    is_system_role: true,
    permissions: [{ module: 'admin', actions: ['READ'] }],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Standard analyst access',
    is_system_role: true,
    permissions: [{ module: 'alerts', actions: ['READ'] }],
  });

  adminUser = await User.create({
    username: 'admin',
    email: 'admin@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: adminRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Admin', last_name: 'User', title: 'SecOps Lead' },
  });

  managerUser = await User.create({
    username: 'manager',
    email: 'manager@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: managerRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'SOC', last_name: 'Manager', title: 'SOC Operations' },
  });

  analystUser = await User.create({
    username: 'analyst',
    email: 'analyst@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: analystRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Security', last_name: 'Analyst', title: 'Analyst Tier 1' },
  });

  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    role: 'ADMIN',
  });

  managerToken = generateAccessToken({
    sub: managerUser._id.toString(),
    username: managerUser.username,
    role: 'SOC_MANAGER',
  });

  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    role: 'SECURITY_ANALYST',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('UI Audit & Repair API Endpoints (/api/v1/ui-audit)', () => {
  // 1. Authentication & RBAC
  describe('Authentication & RBAC Enforcement', () => {
    it('should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/ui-audit/overview');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
    });

    it('should forbid unauthorized role (SECURITY_ANALYST) with 403', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/overview')
        .set('Authorization', `Bearer ${analystToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
    });

    it('should allow SOC_MANAGER role with 200', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/overview')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should allow ADMIN role with 200', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/overview')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // 2. Audit Overview
  describe('GET /api/v1/ui-audit/overview', () => {
    it('should return audit overview data with summary and metadata', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/overview')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data).toHaveProperty('available');
      expect(res.body.data).toHaveProperty('proposals_summary');
      if (res.body.data.available) {
        expect(res.body.data.summary).toBeDefined();
        expect(res.body.data.summary).toHaveProperty('total_checks');
        expect(res.body.data.summary).toHaveProperty('severity_breakdown');
      }
    });
  });

  // 3. Issues Explorer
  describe('GET /api/v1/ui-audit/issues', () => {
    it('should return paginated issues list', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/issues?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
      expect(res.body.pagination.page).toBe(1);
    });

    it('should support severity filter', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/issues?severity=LOW')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      for (const issue of res.body.data) {
        expect(issue.severity).toBe('LOW');
      }
    });

    it('should support search query filter', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/issues?search=target')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // 4. Proposals Register
  describe('GET /api/v1/ui-audit/proposals', () => {
    it('should return proposals list with state counts', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/proposals')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.state_counts).toBeDefined();
    });

    it('should filter proposals by state', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/proposals?state=NEEDS_MANUAL_REVIEW')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      for (const p of res.body.data) {
        expect(p.state).toBe('NEEDS_MANUAL_REVIEW');
      }
    });
  });

  // 5. Proposal By ID & Validation
  describe('GET /api/v1/ui-audit/proposals/:id', () => {
    it('should reject invalid proposal ID format with 400', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/proposals/invalid!@#$id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_PROPOSAL_ID');
    });

    it('should return 404 for non-existent proposal ID', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/proposals/prop-non-existent-999999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('PROPOSAL_NOT_FOUND');
    });
  });

  // 6. Screenshot Security & Path Traversal Prevention
  describe('GET /api/v1/ui-audit/evidence/screenshot/:filename', () => {
    it('should reject path traversal in screenshot filename with 400', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/evidence/screenshot/..%2F..%2Fpackage.json')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should reject non-image file extensions with 400', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/evidence/screenshot/report.txt')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_SCREENSHOT_NAME');
    });

    it('should return 404 for missing image file', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/evidence/screenshot/non_existent_image_123.png')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 200 for valid existing screenshot', async () => {
      const reportsDir = getReportsDir();
      const screenshotsDir = path.join(reportsDir, 'screenshots');
      if (fs.existsSync(screenshotsDir)) {
        const files = fs.readdirSync(screenshotsDir);
        const validPng = files.find((f) => f.endsWith('.png'));
        if (validPng) {
          const res = await request(app)
            .get(`/api/v1/ui-audit/evidence/screenshot/${validPng}`)
            .set('Authorization', `Bearer ${adminToken}`);

          expect(res.status).toBe(200);
          expect(res.headers['content-type']).toContain('image/png');
        }
      }
    });
  });

  // 7. Audit History
  describe('GET /api/v1/ui-audit/history', () => {
    it('should return historical audit report runs', async () => {
      const res = await request(app)
        .get('/api/v1/ui-audit/history')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });
});
