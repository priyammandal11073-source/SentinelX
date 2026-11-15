import { Request, Response, NextFunction } from 'express';
import * as adminService from '../services/adminService.js';
import { AuditActorContext } from '../services/adminService.js';

function getActor(req: Request): AuditActorContext {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.ip || '127.0.0.1';

  return {
    user_id: req.user?._id || req.user?.id || null,
    username: req.user?.username || 'ANONYMOUS',
    role: req.user?.role || 'UNKNOWN',
    ip_address: ip,
    user_agent: (req.headers['user-agent'] as string) || 'Unknown',
  };
}

// --------------------------------------------------------------------------
// 1. User Management Handlers
// --------------------------------------------------------------------------

export async function listUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, search, role_id, status } = req.query;

    const result = await adminService.listUsers({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search: search as string,
      role_id: role_id as string,
      status: status as string,
    });

    res.status(200).json({
      success: true,
      data: result.users,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function createUserHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const user = await adminService.createUser(req.body, actor);

    res.status(201).json({
      success: true,
      data: user,
      message: 'User account successfully provisioned',
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUserHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const user = await adminService.updateUser(id, req.body, actor);

    res.status(200).json({
      success: true,
      data: user,
      message: 'User account successfully updated',
    });
  } catch (err) {
    next(err);
  }
}

export async function resetUserPasswordHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const { password } = req.body;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await adminService.resetUserPassword(id, password, actor);

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// --------------------------------------------------------------------------
// 2. Roles & Permissions Handlers
// --------------------------------------------------------------------------

export async function listRolesHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const roles = await adminService.listRoles();

    res.status(200).json({
      success: true,
      data: roles,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPermissionsHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const catalog = await adminService.getPermissionCatalog();

    res.status(200).json({
      success: true,
      data: catalog,
    });
  } catch (err) {
    next(err);
  }
}

export async function createRoleHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const role = await adminService.createRole(req.body, actor);

    res.status(201).json({
      success: true,
      data: role,
      message: 'Role created successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function updateRoleHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const role = await adminService.updateRole(id, req.body, actor);

    res.status(200).json({
      success: true,
      data: role,
      message: 'Role updated successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteRoleHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await adminService.deleteRole(id, actor);

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

// --------------------------------------------------------------------------
// 3. System Settings & Retention Handlers
// --------------------------------------------------------------------------

export async function getSettingsHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const settings = await adminService.getSettings();

    res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSettingsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const updates = Array.isArray(req.body) ? req.body : req.body.settings;

    const settings = await adminService.updateSettings(updates, actor);

    res.status(200).json({
      success: true,
      data: settings,
      message: 'System settings updated successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function executeRetentionHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const actor = getActor(req);
    const { dryRun, targets } = req.body || {};

    const summary = await adminService.executeRetention({ dryRun, targets }, actor);

    res.status(200).json({
      success: true,
      data: summary,
      message: dryRun !== false ? 'Dry-run retention analysis completed' : 'Data retention cleanup executed',
    });
  } catch (err) {
    next(err);
  }
}

// --------------------------------------------------------------------------
// 4. System Health Handler
// --------------------------------------------------------------------------

export async function getSystemHealthHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const health = await adminService.getSystemHealth();

    res.status(200).json({
      success: true,
      data: health,
    });
  } catch (err) {
    next(err);
  }
}

// --------------------------------------------------------------------------
// 5. Audit Log Explorer Handler
// --------------------------------------------------------------------------

export async function listAuditLogsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, search, actor, action, resource, status, start_date, end_date } = req.query;

    const result = await adminService.listAuditLogs({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search: search as string,
      actor: actor as string,
      action: action as string,
      resource: resource as string,
      status: status as any,
      start_date: start_date as string,
      end_date: end_date as string,
    });

    res.status(200).json({
      success: true,
      data: result.logs,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}
