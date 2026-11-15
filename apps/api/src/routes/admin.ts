import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import {
  listUsersHandler,
  createUserHandler,
  updateUserHandler,
  resetUserPasswordHandler,
  listRolesHandler,
  getPermissionsHandler,
  createRoleHandler,
  updateRoleHandler,
  deleteRoleHandler,
  getSettingsHandler,
  updateSettingsHandler,
  executeRetentionHandler,
  getSystemHealthHandler,
  listAuditLogsHandler,
} from '../controllers/adminController.js';

export const adminRouter = Router();

// Enforce strict authentication and administrative role access across all admin routes
adminRouter.use(authenticate);
adminRouter.use(authorizeRoles('ADMIN'));

// User Management
adminRouter.get('/users', listUsersHandler);
adminRouter.post('/users', createUserHandler);
adminRouter.patch('/users/:id', updateUserHandler);
adminRouter.post('/users/:id/reset-password', resetUserPasswordHandler);

// Roles & Permissions
adminRouter.get('/roles', listRolesHandler);
adminRouter.get('/permissions', getPermissionsHandler);
adminRouter.post('/roles', createRoleHandler);
adminRouter.patch('/roles/:id', updateRoleHandler);
adminRouter.delete('/roles/:id', deleteRoleHandler);

// System Settings & Retention
adminRouter.get('/settings', getSettingsHandler);
adminRouter.patch('/settings', updateSettingsHandler);
adminRouter.post('/retention/execute', executeRetentionHandler);

// System Health & Monitoring
adminRouter.get('/system-health', getSystemHealthHandler);

// Audit Log Explorer
adminRouter.get('/audit-logs', listAuditLogsHandler);
