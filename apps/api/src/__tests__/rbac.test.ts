import { describe, it, expect } from 'vitest';
import express, { Request, Response } from 'express';
import request from 'supertest';
import { authorizeRoles, authorizePermission } from '../middleware/auth.js';
import { errorHandler } from '../middleware/errorHandler.js';
import '../types/auth.js';

describe('RBAC Authorization Middleware Tests', () => {
  // Test app with synthetic req.user injection for pure middleware verification
  const createTestApp = (userContext: any) => {
    const testApp = express();
    testApp.use((req, _res, next) => {
      req.user = userContext;
      next();
    });

    testApp.get('/admin-only', authorizeRoles('ADMIN'), (_req: Request, res: Response) => {
      res.json({ success: true, message: 'Welcome Admin' });
    });

    testApp.get(
      '/manager-or-admin',
      authorizeRoles('ADMIN', 'SOC_MANAGER'),
      (_req: Request, res: Response) => {
        res.json({ success: true, message: 'Welcome Manager or Admin' });
      }
    );

    testApp.get(
      '/alerts/read',
      authorizePermission('alerts', 'READ'),
      (_req: Request, res: Response) => {
        res.json({ success: true, message: 'Alerts read permitted' });
      }
    );

    testApp.delete(
      '/rules/delete',
      authorizePermission('rules', 'DELETE'),
      (_req: Request, res: Response) => {
        res.json({ success: true, message: 'Rules delete permitted' });
      }
    );

    testApp.use(errorHandler);
    return testApp;
  };

  it('should allow ADMIN access to all roles and permissions', async () => {
    const adminUser = {
      id: 'admin_id_1',
      username: 'admin',
      email: 'admin@sentinelx.local',
      role: 'ADMIN',
      status: 'ACTIVE',
      permissions: [],
    };
    const app = createTestApp(adminUser);

    const r1 = await request(app).get('/admin-only');
    expect(r1.status).toBe(200);

    const r2 = await request(app).get('/manager-or-admin');
    expect(r2.status).toBe(200);

    const r3 = await request(app).get('/alerts/read');
    expect(r3.status).toBe(200);

    const r4 = await request(app).delete('/rules/delete');
    expect(r4.status).toBe(200);
  });

  it('should allow SOC_MANAGER access to manager-or-admin route but deny admin-only route', async () => {
    const managerUser = {
      id: 'mgr_id_1',
      username: 'soc_manager',
      email: 'manager@sentinelx.local',
      role: 'SOC_MANAGER',
      status: 'ACTIVE',
      permissions: [
        { module: 'alerts', actions: ['READ', 'UPDATE'] },
        { module: 'rules', actions: ['READ', 'CREATE', 'UPDATE', 'DELETE'] },
      ],
    };
    const app = createTestApp(managerUser);

    const r1 = await request(app).get('/manager-or-admin');
    expect(r1.status).toBe(200);

    const r2 = await request(app).get('/admin-only');
    expect(r2.status).toBe(403);
    expect(r2.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
  });

  it('should allow SECURITY_ANALYST read access to alerts but deny delete rules', async () => {
    const analystUser = {
      id: 'analyst_id_1',
      username: 'sec_analyst_1',
      email: 'analyst@sentinelx.local',
      role: 'SECURITY_ANALYST',
      status: 'ACTIVE',
      permissions: [
        { module: 'alerts', actions: ['READ', 'UPDATE'] },
        { module: 'events', actions: ['READ'] },
      ],
    };
    const app = createTestApp(analystUser);

    // Analyst has permission for alerts READ
    const r1 = await request(app).get('/alerts/read');
    expect(r1.status).toBe(200);

    // Analyst lacks permission for rules DELETE
    const r2 = await request(app).delete('/rules/delete');
    expect(r2.status).toBe(403);
    expect(r2.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');

    // Analyst is denied from admin routes
    const r3 = await request(app).get('/admin-only');
    expect(r3.status).toBe(403);
  });
});

