import { Types } from 'mongoose';
import { User, IUser, UserStatus } from '../models/User.js';
import { Role, IRole } from '../models/Role.js';
import { SystemSetting, ISystemSetting, SettingCategory, SettingValueType } from '../models/SystemSetting.js';
import { AuditLog, IAuditLog } from '../models/AuditLog.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { Alert } from '../models/Alert.js';
import { Incident } from '../models/Incident.js';
import { Endpoint } from '../models/Endpoint.js';
import { Agent } from '../models/Agent.js';
import { ResponsePlaybook } from '../models/ResponsePlaybook.js';
import { PlaybookExecution } from '../models/PlaybookExecution.js';
import { InvestigationEvidence } from '../models/InvestigationEvidence.js';
import { GeneratedReport } from '../models/GeneratedReport.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { recordAudit } from './auditService.js';
import { AuthSecurityService } from './authSecurityService.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';
import { encryptSettingValue, decryptSettingValue, isEncryptedValue } from '../utils/crypto.js';
import { ApiError } from '../utils/errors.js';
import { createSafeRegExp } from '../utils/regex.js';
import { env } from '../config/env.js';
import { getSettingNumber, invalidateRuntimeSettingsCache, parseBooleanValue } from './settingsRuntimeService.js';
import { disconnectUserSockets } from './socketService.js';
import fs from 'fs';
import path from 'path';

import { REPORT_STORAGE_DIR } from './reportingService.js';

export interface AuditActorContext {
  user_id?: Types.ObjectId | string | null;
  username: string;
  role?: string;
  ip_address: string;
  user_agent?: string;
}

export interface ListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role_id?: string;
  status?: string;
}

export interface CreateUserData {
  username: string;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role_id: string;
  status?: UserStatus;
  title?: string;
  department?: string;
}

export interface UpdateUserData {
  first_name?: string;
  last_name?: string;
  title?: string;
  department?: string;
  role_id?: string;
  status?: UserStatus;
}

export interface CreateRoleData {
  name: string;
  display_name: string;
  description: string;
  permissions: Array<{ module: string; actions: ('CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXECUTE')[] }>;
}

export interface UpdateRoleData {
  display_name?: string;
  description?: string;
  permissions?: Array<{ module: string; actions: ('CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXECUTE')[] }>;
}

export interface SettingUpdateItem {
  key: string;
  value: unknown;
}

export interface RetentionExecutionOptions {
  dryRun?: boolean;
  targets?: ('security_events' | 'audit_logs' | 'playbook_executions' | 'generated_reports')[];
}

export interface ListAuditLogsParams {
  page?: number;
  limit?: number;
  search?: string;
  actor?: string;
  action?: string;
  resource?: string;
  status?: 'SUCCESS' | 'FAILURE';
  start_date?: string;
  end_date?: string;
}

const PERMISSION_CATALOG = [
  { module: 'alerts', description: 'Real-time alert triage, disposition and workflow tracking' },
  { module: 'incidents', description: 'Incident response lifecycle, containment and timeline evidence' },
  { module: 'events', description: 'Telemetry log exploration and raw security event queries' },
  { module: 'rules', description: 'Sigma and YAML detection rule engineering and deployment' },
  { module: 'endpoints', description: 'Host endpoint inventory, status and isolation actions' },
  { module: 'agents', description: 'Endpoint telemetry agent lifecycle and enrollment tokens' },
  { module: 'iocs', description: 'Threat intelligence indicators, feeds and lookup matching' },
  { module: 'reports', description: 'Executive, compliance and audit report generation' },
  { module: 'compliance', description: 'Regulatory frameworks, control mappings, evidence linking and audits' },
  { module: 'users', description: 'User account creation, directory access and status management' },
  { module: 'settings', description: 'System configuration, retention policies and parameter tuning' },
  { module: 'audit', description: 'Administrative and security audit trail exploration' },
  { module: 'dashboard', description: 'High-level SOC metric visual analytics and KPI widgets' },
  { module: 'playbooks', description: 'Automated response playbooks and execution orchestration' },
  { module: 'admin', description: 'Full system administration, role assignment and maintenance' },
];

const DEFAULT_SYSTEM_SETTINGS: Array<{
  key: string;
  value: unknown;
  value_type: SettingValueType;
  category: SettingCategory;
  description: string;
  is_sensitive: boolean;
}> = [
  {
    key: 'system_organization_name',
    value: 'SentinelX SOC Operations',
    value_type: 'STRING',
    category: 'GENERAL',
    description: 'Enterprise organization name displayed on platform headers and generated reports.',
    is_sensitive: false,
  },
  {
    key: 'system_platform_title',
    value: 'SentinelX SOC Platform',
    value_type: 'STRING',
    category: 'GENERAL',
    description: 'Instance title displayed across headers and browser tabs.',
    is_sensitive: false,
  },
  {
    key: 'system_default_timezone',
    value: 'UTC',
    value_type: 'STRING',
    category: 'GENERAL',
    description: 'Standard timezone used for timestamp normalization and scheduled jobs.',
    is_sensitive: false,
  },
  {
    key: 'system_datetime_format',
    value: 'YYYY-MM-DD HH:mm:ss',
    value_type: 'STRING',
    category: 'GENERAL',
    description: 'Default date and timestamp presentation format across logs and incident timelines.',
    is_sensitive: false,
  },
  {
    key: 'system_default_landing_page',
    value: 'dashboard',
    value_type: 'STRING',
    category: 'GENERAL',
    description: 'Default module presented to analysts upon initial session authentication.',
    is_sensitive: false,
  },
  {
    key: 'system_banner_message',
    value: 'UNAUTHORIZED ACCESS PROHIBITED - All activities are monitored and logged.',
    value_type: 'STRING',
    category: 'GENERAL',
    description: 'Security and compliance banner message displayed on user authentication.',
    is_sensitive: false,
  },
  {
    key: 'session_timeout_minutes',
    value: 60,
    value_type: 'NUMBER',
    category: 'SECURITY',
    description: 'Inactivity timeout duration before requiring analyst re-authentication (minutes).',
    is_sensitive: false,
  },
  {
    key: 'password_min_length',
    value: 8,
    value_type: 'NUMBER',
    category: 'SECURITY',
    description: 'Minimum character length required for user account passwords.',
    is_sensitive: false,
  },
  {
    key: 'max_failed_logins',
    value: 5,
    value_type: 'NUMBER',
    category: 'SECURITY',
    description: 'Maximum consecutive failed login attempts before temporary account lockout.',
    is_sensitive: false,
  },
  {
    key: 'lockout_duration_minutes',
    value: 30,
    value_type: 'NUMBER',
    category: 'SECURITY',
    description: 'Duration in minutes an account remains locked after exceeding failed attempts.',
    is_sensitive: false,
  },
  {
    key: 'mfa_enforced',
    value: false,
    value_type: 'BOOLEAN',
    category: 'SECURITY',
    description: 'Enforce multi-factor authentication across all privileged SOC analyst roles.',
    is_sensitive: false,
  },
  {
    key: 'retention_days',
    value: 14,
    value_type: 'NUMBER',
    category: 'RETENTION',
    description: 'Automatic Time-To-Live (TTL) retention period for raw security events (in days).',
    is_sensitive: false,
  },
  {
    key: 'retention_days_audit',
    value: 90,
    value_type: 'NUMBER',
    category: 'RETENTION',
    description: 'Retention window for immutable administrative and security audit trail logs (days).',
    is_sensitive: false,
  },
  {
    key: 'retention_days_reports',
    value: 30,
    value_type: 'NUMBER',
    category: 'RETENTION',
    description: 'Retention period for generated executive and regulatory report files (days).',
    is_sensitive: false,
  },
  {
    key: 'retention_days_playbooks',
    value: 60,
    value_type: 'NUMBER',
    category: 'RETENTION',
    description: 'Retention duration for historical automated playbook execution logs (days).',
    is_sensitive: false,
  },
  {
    key: 'agent_heartbeat_timeout_sec',
    value: 90,
    value_type: 'NUMBER',
    category: 'AGENT',
    description: 'Threshold period before an unresponsive agent is marked OFFLINE (seconds).',
    is_sensitive: false,
  },
  {
    key: 'agent_heartbeat_interval_sec',
    value: 30,
    value_type: 'NUMBER',
    category: 'AGENT',
    description: 'Target telemetry cadence interval for enrolled Windows agent heartbeats (seconds).',
    is_sensitive: false,
  },
  {
    key: 'agent_require_tls',
    value: false,
    value_type: 'BOOLEAN',
    category: 'AGENT',
    description: 'Mandate strict TLS certificate verification on all remote endpoint agent connections.',
    is_sensitive: false,
  },
  {
    key: 'rate_limit_per_agent',
    value: 100,
    value_type: 'NUMBER',
    category: 'INGESTION',
    description: 'Maximum event batches permitted per minute per agent key.',
    is_sensitive: false,
  },
  {
    key: 'ingestion_max_batch_size',
    value: 500,
    value_type: 'NUMBER',
    category: 'INGESTION',
    description: 'Maximum number of security events accepted in a single ingestion batch payload.',
    is_sensitive: false,
  },
  {
    key: 'detection_batch_interval_ms',
    value: 2000,
    value_type: 'NUMBER',
    category: 'DETECTION',
    description: 'Interval in milliseconds between detection engine rule evaluation batches.',
    is_sensitive: false,
  },
  {
    key: 'detection_max_workers',
    value: 4,
    value_type: 'NUMBER',
    category: 'DETECTION',
    description: 'Maximum parallel rule evaluation workers in the detection pipeline.',
    is_sensitive: false,
  },
  {
    key: 'alert_auto_suppress_duplicates',
    value: true,
    value_type: 'BOOLEAN',
    category: 'DETECTION',
    description: 'Automatically suppress and group duplicate identical alerts within detection window.',
    is_sensitive: false,
  },
  {
    key: 'detection_api_key',
    value: env.INTERNAL_SERVICE_KEY || '',
    value_type: 'STRING',
    category: 'DETECTION',
    description: 'Internal shared authentication key for detection service pipeline communications.',
    is_sensitive: true,
  },
  {
    key: 'notifications_enabled',
    value: true,
    value_type: 'BOOLEAN',
    category: 'NOTIFICATION',
    description: 'Enable real-time in-app alert toast notifications.',
    is_sensitive: false,
  },
  {
    key: 'notifications_min_severity',
    value: 'HIGH',
    value_type: 'STRING',
    category: 'NOTIFICATION',
    description: 'Minimum severity threshold required to trigger audio and banner notifications.',
    is_sensitive: false,
  },
  {
    key: 'notifications_sound_enabled',
    value: true,
    value_type: 'BOOLEAN',
    category: 'NOTIFICATION',
    description: 'Play subtle auditory alert chime when critical incidents are detected.',
    is_sensitive: false,
  },
];

/**
 * Ensures system settings collection is initialized with baseline keys
 */
export async function ensureDefaultSettings(): Promise<void> {
  for (const def of DEFAULT_SYSTEM_SETTINGS) {
    const exists = await SystemSetting.findOne({ key: def.key });
    if (!exists) {
      const storedValue = def.is_sensitive ? encryptSettingValue(String(def.value)) : def.value;
      await SystemSetting.create({
        key: def.key,
        value: storedValue,
        value_type: def.value_type,
        category: def.category,
        description: def.description,
        is_sensitive: def.is_sensitive,
        updated_at: new Date(),
      });
    } else if (exists.is_sensitive && typeof exists.value === 'string' && !isEncryptedValue(exists.value)) {
      // Migrate legacy plaintext sensitive settings to AES-256-GCM encryption at rest
      exists.value = encryptSettingValue(exists.value);
      await exists.save();
    }
  }
}

// --------------------------------------------------------------------------
// 1. USER MANAGEMENT
// --------------------------------------------------------------------------

export async function listUsers(params: ListUsersParams = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
  const skip = (page - 1) * limit;

  const query: Record<string, any> = {};

  if (params.status && params.status !== 'ALL') {
    query.status = params.status;
  }

  if (params.role_id) {
    if (!Types.ObjectId.isValid(params.role_id)) {
      throw ApiError.badRequest('Invalid role_id format');
    }
    query.role_id = new Types.ObjectId(params.role_id);
  }

  if (params.search && params.search.trim()) {
    const term = params.search.trim();
    const regex = createSafeRegExp(term, 'i');
    query.$or = [
      { username: regex },
      { email: regex },
      { 'profile.first_name': regex },
      { 'profile.last_name': regex },
      { 'profile.title': regex },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .populate('role_id', 'name display_name is_system_role')
      .select('-password_hash -security.refresh_token_family')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(query),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function createUser(data: CreateUserData, actor: AuditActorContext) {
  if (!data.username || !data.email || !data.password || !data.first_name || !data.last_name || !data.role_id) {
    throw ApiError.badRequest('Username, email, password, first name, last name, and role are required');
  }

  const usernameClean = data.username.trim().toLowerCase();
  const emailClean = data.email.trim().toLowerCase();

  if (!/^[a-zA-Z0-9_-]{3,30}$/.test(usernameClean)) {
    throw ApiError.badRequest('Username must be 3-30 alphanumeric characters, underscores or dashes');
  }

  if (!/^\S+@\S+\.\S+$/.test(emailClean)) {
    throw ApiError.badRequest('Invalid email address format');
  }

  const existingUser = await User.findOne({
    $or: [{ username: usernameClean }, { email: emailClean }],
  });
  if (existingUser) {
    if (existingUser.username === usernameClean) {
      throw ApiError.conflict(`Username '${usernameClean}' is already registered`, 'USERNAME_TAKEN');
    }
    throw ApiError.conflict(`Email '${emailClean}' is already registered`, 'EMAIL_TAKEN');
  }

  const role = await Role.findById(data.role_id);
  if (!role) {
    throw ApiError.notFound(`Role not found for ID '${data.role_id}'`);
  }

  const minLength = await getSettingNumber('password_min_length', 8, 8, 32);
  const passValidation = validatePasswordStrength(data.password, minLength);
  if (!passValidation.isValid) {
    throw ApiError.badRequest(passValidation.message || 'Password does not meet complexity requirements');
  }

  const hashedPassword = await hashPassword(data.password, minLength);

  const newUser = await User.create({
    username: usernameClean,
    email: emailClean,
    password_hash: hashedPassword,
    role_id: role._id,
    status: data.status || 'ACTIVE',
    profile: {
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      title: data.title ? data.title.trim() : '',
      department: data.department ? data.department.trim() : '',
    },
    security: {
      failed_login_attempts: 0,
      lockout_until: undefined,
      password_changed_at: new Date(),
    },
  });

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'USER_CREATED',
    target_resource: {
      collection_name: 'users',
      resource_id: newUser._id.toString(),
    },
    status: 'SUCCESS',
    change_delta: {
      after: {
        username: newUser.username,
        email: newUser.email,
        role: role.name,
        status: newUser.status,
      },
    },
  });

  const createdRecord = await User.findById(newUser._id)
    .populate('role_id', 'name display_name is_system_role')
    .select('-password_hash -security.refresh_token_family')
    .lean();

  return createdRecord;
}

export async function updateUser(userId: string, data: UpdateUserData, actor: AuditActorContext) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('Invalid user ID format');
  }

  // Acquire serialization lock to protect concurrent last-admin evaluation
  const release = await adminMutationMutex.acquire();
  try {
    const user = await User.findById(userId).populate<{ role_id: IRole }>('role_id');
    if (!user) {
      throw ApiError.notFound('User not found');
    }

  const targetRole = user.role_id as IRole;
  const isTargetAdmin = targetRole && targetRole.name === 'ADMIN';
  const isTargetActive = user.status === 'ACTIVE';

  const actorIdStr = actor.user_id ? actor.user_id.toString() : '';
  const isSelf = actorIdStr === user._id.toString();

  // Self-protection: cannot disable or demote self
  if (isSelf) {
    if (data.status && data.status !== 'ACTIVE') {
      throw ApiError.badRequest('Administrators cannot disable or suspend their own account', 'SELF_DISABLE_PROHIBITED');
    }
    if (data.role_id && data.role_id.toString() !== targetRole._id.toString()) {
      throw ApiError.badRequest('Administrators cannot demote or reassign their own role', 'SELF_DEMOTION_PROHIBITED');
    }
  }

  // Last-admin protection: check if modifying an active admin away from active or away from ADMIN role
  const isStatusDeactivation = data.status && data.status !== 'ACTIVE';
  let isRoleDemotion = false;

  let newRoleDoc: IRole | null = null;
  if (data.role_id && data.role_id.toString() !== targetRole._id.toString()) {
    newRoleDoc = await Role.findById(data.role_id);
    if (!newRoleDoc) {
      throw ApiError.notFound('New assigned role does not exist');
    }
    if (newRoleDoc.name !== 'ADMIN') {
      isRoleDemotion = true;
    }
  }

  if (isTargetAdmin && isTargetActive && (isStatusDeactivation || isRoleDemotion)) {
    // Count remaining active administrators excluding this user
    const adminRoleDoc = await Role.findOne({ name: 'ADMIN' });
    if (adminRoleDoc) {
      const activeAdminCount = await User.countDocuments({
        role_id: adminRoleDoc._id,
        status: 'ACTIVE',
        _id: { $ne: user._id },
      });

      if (activeAdminCount === 0) {
        throw ApiError.badRequest(
          'Cannot demote or deactivate the last active administrator in the system',
          'LAST_ADMIN_PROTECTED'
        );
      }
    }
  }

  const beforeSnapshot = {
    profile: { ...user.profile },
    status: user.status,
    role_id: targetRole._id.toString(),
    role_name: targetRole.name,
  };

  // Apply updates
  if (data.first_name) user.profile.first_name = data.first_name.trim();
  if (data.last_name) user.profile.last_name = data.last_name.trim();
  if (data.title !== undefined) user.profile.title = data.title.trim();
  if (data.department !== undefined) user.profile.department = data.department.trim();
  if (data.status) user.status = data.status;
  if (newRoleDoc) (user as any).role_id = newRoleDoc._id;

  await user.save();

  // Only revoke active sessions and disconnect live sockets when status becomes non-ACTIVE or role changes
  const statusChangedToInactive = Boolean(
    data.status && data.status !== beforeSnapshot.status && data.status !== 'ACTIVE'
  );
  const roleChanged = Boolean(newRoleDoc);
  if (statusChangedToInactive || roleChanged) {
    await RefreshToken.updateMany({ user_id: user._id, is_revoked: false }, { is_revoked: true });
    disconnectUserSockets(user._id.toString());
  }

  const afterSnapshot = {
    profile: { ...user.profile },
    status: user.status,
    role_id: (newRoleDoc ? newRoleDoc._id : targetRole._id).toString(),
    role_name: newRoleDoc ? newRoleDoc.name : targetRole.name,
  };

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'USER_UPDATED',
    target_resource: {
      collection_name: 'users',
      resource_id: user._id.toString(),
    },
    status: 'SUCCESS',
    change_delta: {
      before: beforeSnapshot,
      after: afterSnapshot,
    },
  });

  const updatedRecord = await User.findById(user._id)
    .populate('role_id', 'name display_name is_system_role')
    .select('-password_hash -security.refresh_token_family')
    .lean();

  return updatedRecord;
  } finally {
    release();
  }
}

export async function resetUserPassword(userId: string, newPassword: string, actor: AuditActorContext) {
  if (!Types.ObjectId.isValid(userId)) {
    throw ApiError.badRequest('Invalid user ID format');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const minLength = await getSettingNumber('password_min_length', 8, 8, 32);
  const passValidation = validatePasswordStrength(newPassword, minLength);
  if (!passValidation.isValid) {
    throw ApiError.badRequest(passValidation.message || 'Password does not meet complexity requirements');
  }

  const passwordHash = await hashPassword(newPassword, minLength);

  user.password_hash = passwordHash;
  user.security.failed_login_attempts = 0;
  user.security.lockout_until = undefined;
  user.security.password_changed_at = new Date();
  if (user.status === 'LOCKED') {
    user.status = 'ACTIVE';
  }

  await user.save();

  // Invalidate all existing refresh tokens and live sockets for this user upon password reset
  await RefreshToken.updateMany({ user_id: user._id, is_revoked: false }, { is_revoked: true });
  disconnectUserSockets(user._id.toString());

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'USER_PASSWORD_RESET',
    target_resource: {
      collection_name: 'users',
      resource_id: user._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      target_username: user.username,
      forced_unlock: true,
    },
  });

  await AuthSecurityService.createSecurityAlert({
    userId: user._id,
    eventType: 'PASSWORD_CHANGED',
    severity: 'warning',
    title: 'Password reset by SOC administrator',
    description: `Your passphrase was reset by administrator ${actor.username} from ${actor.ip_address}.`,
    ipAddress: actor.ip_address,
    userAgent: actor.user_agent,
  });

  return { success: true, message: `Password for user '${user.username}' successfully reset.` };
}

// --------------------------------------------------------------------------
// 2. ROLE & PERMISSION ADMINISTRATION
// --------------------------------------------------------------------------

export async function getPermissionCatalog() {
  return PERMISSION_CATALOG;
}

export interface IRoleWithCount {
  _id: Types.ObjectId;
  name: string;
  display_name: string;
  description: string;
  is_system_role: boolean;
  permissions: Array<{ module: string; actions: string[] }>;
  user_count: number;
  created_at?: Date;
  updated_at?: Date;
}

export interface ISettingResponseItem {
  _id: Types.ObjectId;
  key: string;
  value: unknown;
  value_type: SettingValueType;
  category: SettingCategory;
  description: string;
  is_sensitive: boolean;
  updated_by?: Types.ObjectId | null;
  updated_at: Date;
}

export async function listRoles(): Promise<IRoleWithCount[]> {
  const roles = await Role.find().sort({ is_system_role: -1, name: 1 }).lean();

  // Aggregate user counts assigned to each role
  const userCounts = await User.aggregate<{ _id: Types.ObjectId; count: number }>([
    {
      $group: {
        _id: '$role_id',
        count: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map<string, number>();
  for (const item of userCounts) {
    if (item._id) {
      countMap.set(item._id.toString(), item.count);
    }
  }

  const rolesWithCounts = roles.map((r) => ({
    ...r,
    user_count: countMap.get(r._id.toString()) || 0,
  }));

  return rolesWithCounts;
}

export async function createRole(data: CreateRoleData, actor: AuditActorContext) {
  if (!data.name || !data.display_name || !data.description || !data.permissions) {
    throw ApiError.badRequest('Role name, display name, description, and permissions are required');
  }

  const cleanName = data.name.trim().toUpperCase();
  if (!/^[A-Z0-9_]{3,30}$/.test(cleanName)) {
    throw ApiError.badRequest('Role name must be 3-30 characters with uppercase letters, numbers, and underscores');
  }

  const existing = await Role.findOne({ name: cleanName });
  if (existing) {
    throw ApiError.conflict(`Role '${cleanName}' already exists`, 'ROLE_EXISTS');
  }

  const validModules = new Set(PERMISSION_CATALOG.map((p) => p.module));
  const validActions = new Set(['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE']);

  for (const perm of data.permissions) {
    if (!validModules.has(perm.module)) {
      throw ApiError.badRequest(`Unknown permission module '${perm.module}'`);
    }
    for (const act of perm.actions) {
      if (!validActions.has(act)) {
        throw ApiError.badRequest(`Invalid permission action '${act}'`);
      }
    }
  }

  const role = await Role.create({
    name: cleanName,
    display_name: data.display_name.trim(),
    description: data.description.trim(),
    is_system_role: false,
    permissions: data.permissions,
  });

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'ROLE_CREATED',
    target_resource: {
      collection_name: 'roles_permissions',
      resource_id: role._id.toString(),
    },
    status: 'SUCCESS',
    change_delta: {
      after: {
        name: role.name,
        display_name: role.display_name,
        is_system_role: false,
        permissions_count: role.permissions.length,
      },
    },
  });

  return {
    ...role.toObject(),
    user_count: 0,
  };
}

export async function updateRole(roleId: string, data: UpdateRoleData, actor: AuditActorContext) {
  if (!Types.ObjectId.isValid(roleId)) {
    throw ApiError.badRequest('Invalid role ID format');
  }

  const role = await Role.findById(roleId);
  if (!role) {
    throw ApiError.notFound('Role not found');
  }

  if (role.is_system_role) {
    if (data.permissions) {
      throw ApiError.badRequest('Permissions for built-in system roles cannot be modified', 'BUILT_IN_ROLE_IMMUTABLE');
    }
  }

  if (data.permissions) {
    const validModules = new Set(PERMISSION_CATALOG.map((p) => p.module));
    const validActions = new Set(['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE']);
    for (const perm of data.permissions) {
      if (!validModules.has(perm.module)) {
        throw ApiError.badRequest(`Unknown permission module '${perm.module}'`);
      }
      for (const act of perm.actions) {
        if (!validActions.has(act)) {
          throw ApiError.badRequest(`Invalid permission action '${act}'`);
        }
      }
    }
    role.permissions = data.permissions;
  }

  if (data.display_name) role.display_name = data.display_name.trim();
  if (data.description) role.description = data.description.trim();

  await role.save();

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'ROLE_UPDATED',
    target_resource: {
      collection_name: 'roles_permissions',
      resource_id: role._id.toString(),
    },
    status: 'SUCCESS',
    change_delta: {
      after: {
        name: role.name,
        display_name: role.display_name,
        permissions_count: role.permissions.length,
      },
    },
  });

  const userCount = await User.countDocuments({ role_id: role._id });
  return {
    ...role.toObject(),
    user_count: userCount,
  };
}

export async function deleteRole(roleId: string, actor: AuditActorContext) {
  if (!Types.ObjectId.isValid(roleId)) {
    throw ApiError.badRequest('Invalid role ID format');
  }

  const role = await Role.findById(roleId);
  if (!role) {
    throw ApiError.notFound('Role not found');
  }

  if (role.is_system_role) {
    throw ApiError.badRequest('Built-in system roles cannot be deleted', 'BUILT_IN_ROLE_IMMUTABLE');
  }

  const assignedCount = await User.countDocuments({ role_id: role._id });
  if (assignedCount > 0) {
    throw ApiError.conflict(
      `Cannot delete role '${role.display_name}' because it is assigned to ${assignedCount} user(s). Reassign them first.`,
      'ROLE_IN_USE'
    );
  }

  await Role.findByIdAndDelete(role._id);

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'ROLE_DELETED',
    target_resource: {
      collection_name: 'roles_permissions',
      resource_id: role._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      role_name: role.name,
      display_name: role.display_name,
    },
  });

  return { success: true, message: `Role '${role.display_name}' successfully removed.` };
}

// --------------------------------------------------------------------------
// 3. SYSTEM SETTINGS & RETENTION
// --------------------------------------------------------------------------

const SENSITIVE_MASK = '••••••••••••';

/**
 * In-process async serialization lock to guarantee race-condition-free evaluation
 * of last-active-administrator protection under high-concurrency requests.
 */
class AsyncMutex {
  private queue: Array<() => void> = [];
  private locked = false;

  async acquire(): Promise<() => void> {
    return new Promise((resolve) => {
      const run = () => {
        this.locked = true;
        resolve(() => {
          this.locked = false;
          const next = this.queue.shift();
          if (next) next();
        });
      };

      if (!this.locked) {
        run();
      } else {
        this.queue.push(run);
      }
    });
  }
}

const adminMutationMutex = new AsyncMutex();

export async function getSettings(): Promise<ISettingResponseItem[]> {
  await ensureDefaultSettings();

  const settings = await SystemSetting.find().sort({ category: 1, key: 1 }).lean();

  return settings.map((s) => ({
    ...s,
    value: s.is_sensitive ? SENSITIVE_MASK : s.value,
  })) as ISettingResponseItem[];
}

export async function updateSettings(
  updates: SettingUpdateItem[],
  actor: AuditActorContext
): Promise<ISettingResponseItem[]> {
  if (!Array.isArray(updates) || updates.length === 0) {
    throw ApiError.badRequest('An array of setting update objects is required');
  }

  await ensureDefaultSettings();

  const auditDeltaBefore: Record<string, unknown> = {};
  const auditDeltaAfter: Record<string, unknown> = {};

  const updatedSettings: ISystemSetting[] = [];

  for (const item of updates) {
    if (!item.key) continue;

    const setting = await SystemSetting.findOne({ key: item.key });
    if (!setting) {
      continue;
    }

    // Never overwrite stored sensitive value if value sent is masked
    const isMaskedInput =
      typeof item.value === 'string' &&
      (item.value === SENSITIVE_MASK || item.value === '********' || /^[\*•]+$/.test(item.value.trim()));

    if (setting.is_sensitive && isMaskedInput) {
      continue;
    }

    let parsedVal = item.value;
    if (setting.value_type === 'NUMBER') {
      parsedVal = Number(item.value);
      if (isNaN(parsedVal as number)) {
        throw ApiError.badRequest(`Value for '${setting.key}' must be a valid number`);
      }
      if (setting.category === 'RETENTION' && (parsedVal as number) < 1) {
        throw ApiError.badRequest(`Retention period '${setting.key}' must be at least 1 day`);
      }
    } else if (setting.value_type === 'BOOLEAN') {
      parsedVal = parseBooleanValue(item.value, false);
    }

    if (setting.key === 'detection_api_key') {
      const candidateKey = typeof parsedVal === 'string' ? parsedVal.trim() : '';
      const disallowedPlaceholders = new Set([
        'sk_live_sentinelx_detection_internal_key',
        'dev_internal_secret_key_change_in_production',
      ]);
      if (candidateKey.length < 32 || disallowedPlaceholders.has(candidateKey)) {
        throw ApiError.badRequest(
          'detection_api_key must be at least 32 characters long and cannot use a placeholder key',
          'INVALID_DETECTION_API_KEY'
        );
      }
      parsedVal = candidateKey;
    }

    auditDeltaBefore[setting.key] = setting.is_sensitive ? SENSITIVE_MASK : setting.value;
    auditDeltaAfter[setting.key] = setting.is_sensitive ? SENSITIVE_MASK : parsedVal;

    // Encrypt sensitive secrets with AES-256-GCM before database write
    const storedVal = setting.is_sensitive ? encryptSettingValue(String(parsedVal)) : parsedVal;
    setting.value = storedVal;
    setting.updated_by = actor.user_id ? new Types.ObjectId(actor.user_id) : null;
    setting.updated_at = new Date();
    await setting.save();

    updatedSettings.push(setting);
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
      user_agent: actor.user_agent,
    },
    action: 'SYSTEM_SETTINGS_UPDATED',
    target_resource: {
      collection_name: 'system_settings',
      resource_id: 'GLOBAL_CONFIG',
    },
    status: 'SUCCESS',
    change_delta: {
      before: auditDeltaBefore,
      after: auditDeltaAfter,
    },
  });

  invalidateRuntimeSettingsCache();

  return getSettings();
}

/**
 * Retrieves the raw decrypted value of a system setting for internal services.
 */
export async function getDecryptedSetting(key: string): Promise<unknown> {
  const setting = await SystemSetting.findOne({ key });
  if (!setting) return null;
  if (setting.is_sensitive && typeof setting.value === 'string' && isEncryptedValue(setting.value)) {
    return decryptSettingValue(setting.value);
  }
  return setting.value;
}

export async function executeRetention(options: RetentionExecutionOptions, actor: AuditActorContext) {
  const dryRun = options.dryRun !== false; // Defaults to dryRun=true for safety
  const targets = options.targets || ['security_events', 'audit_logs', 'playbook_executions', 'generated_reports'];

  await ensureDefaultSettings();

  const settings = await SystemSetting.find({ category: 'RETENTION' }).lean();
  const getSettingVal = (k: string, fallback: number): number => {
    const s = settings.find((item) => item.key === k);
    return s && typeof s.value === 'number' ? s.value : fallback;
  };

  const eventRetentionDays = getSettingVal('retention_days', 14);
  const auditRetentionDays = getSettingVal('retention_days_audit', 90);
  const playbookRetentionDays = getSettingVal('retention_days_playbooks', 60);
  const reportRetentionDays = getSettingVal('retention_days_reports', 30);

  const now = Date.now();
  const eventCutoff = new Date(now - eventRetentionDays * 86400000);
  const auditCutoff = new Date(now - auditRetentionDays * 86400000);
  const playbookCutoff = new Date(now - playbookRetentionDays * 86400000);
  const reportCutoff = new Date(now - reportRetentionDays * 86400000);

  // 1. Gather Preserved Event IDs from Active Incidents and Forensic Evidence
  const activeIncidents = await Incident.find({
    status: { $ne: 'CLOSED' },
  }).select('alert_ids incident_id');

  const activeIncidentStrings = new Set<string>();
  const activeAlertIds = new Set<string>();
  for (const inc of activeIncidents) {
    activeIncidentStrings.add(inc._id.toString());
    if ((inc as any).incident_id) {
      activeIncidentStrings.add((inc as any).incident_id);
    }
    if (Array.isArray(inc.alert_ids)) {
      inc.alert_ids.forEach((id) => activeAlertIds.add(id));
    }
  }

  // Also include alerts under active investigation/triage
  const activeAlerts = await Alert.find({
    $or: [
      { alert_id: { $in: Array.from(activeAlertIds) } },
      { status: { $in: ['NEW', 'ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'CONFIRMED_TRUE_POSITIVE', 'ESCALATED'] } },
    ],
  }).select('trigger_event_ids');

  const preservedEventIds = new Set<string>();
  for (const alert of activeAlerts) {
    if (Array.isArray(alert.trigger_event_ids)) {
      alert.trigger_event_ids.forEach((tid) => preservedEventIds.add(tid));
    }
  }

  // Forensic evidence records must NEVER be purged, and their source references preserved
  const evidenceReportRefs = new Set<string>();
  const evidences = await InvestigationEvidence.find().select('source_record_ref storage_ref');
  for (const ev of evidences) {
    if (ev.source_record_ref) {
      preservedEventIds.add(ev.source_record_ref);
      evidenceReportRefs.add(ev.source_record_ref);
    }
    if (ev.storage_ref) {
      evidenceReportRefs.add(ev.storage_ref);
    }
  }

  const preservedArray = Array.from(preservedEventIds);

  const results: Record<string, { eligible: number; purged: number; cutoff: string }> = {};

  // Target: security_events
  if (targets.includes('security_events')) {
    const eventQuery: Record<string, any> = {
      '@timestamp': { $lt: eventCutoff },
    };

    if (preservedArray.length > 0) {
      const preservedObjectIds = preservedArray
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));
      const preservedClauses: Record<string, any>[] = [
        { '@timestamp': { $lt: eventCutoff } },
        { event_uuid: { $nin: preservedArray } },
      ];
      if (preservedObjectIds.length > 0) {
        preservedClauses.push({ _id: { $nin: preservedObjectIds } });
      }
      eventQuery.$and = preservedClauses;
      delete eventQuery['@timestamp'];
    }

    const eligibleCount = await SecurityEvent.countDocuments(eventQuery);
    let purgedCount = 0;

    if (!dryRun && eligibleCount > 0) {
      const deleteResult = await SecurityEvent.deleteMany(eventQuery);
      purgedCount = deleteResult.deletedCount || 0;
    }

    results.security_events = {
      eligible: eligibleCount,
      purged: purgedCount,
      cutoff: eventCutoff.toISOString(),
    };
  }

  // Target: audit_logs (with evidentiary and active incident safeguards)
  if (targets.includes('audit_logs')) {
    const activeIncidentIdStrs = activeIncidents.map((i) => i._id.toString());
    const auditQuery: Record<string, any> = {
      timestamp: { $lt: auditCutoff },
      'target_resource.collection_name': { $nin: ['investigation_evidence'] },
      $or: [
        { 'target_resource.collection_name': { $ne: 'incidents' } },
        { 'target_resource.resource_id': { $nin: activeIncidentIdStrs } },
      ],
    };

    const eligibleCount = await AuditLog.countDocuments(auditQuery);
    let purgedCount = 0;

    if (!dryRun && eligibleCount > 0) {
      const deleteResult = await AuditLog.deleteMany(auditQuery);
      purgedCount = deleteResult.deletedCount || 0;
    }

    results.audit_logs = {
      eligible: eligibleCount,
      purged: purgedCount,
      cutoff: auditCutoff.toISOString(),
    };
  }

  // Target: playbook_executions
  if (targets.includes('playbook_executions')) {
    const playbookQuery: Record<string, any> = {
      created_at: { $lt: playbookCutoff },
      status: { $in: ['COMPLETED', 'FAILED', 'CANCELLED'] },
    };

    const eligibleCount = await PlaybookExecution.countDocuments(playbookQuery);
    let purgedCount = 0;

    if (!dryRun && eligibleCount > 0) {
      const deleteResult = await PlaybookExecution.deleteMany(playbookQuery);
      purgedCount = deleteResult.deletedCount || 0;
    }

    results.playbook_executions = {
      eligible: eligibleCount,
      purged: purgedCount,
      cutoff: playbookCutoff.toISOString(),
    };
  }

  // Target: generated_reports
  if (targets.includes('generated_reports')) {
    // Select completed/failed reports older than retention cutoff that are not explicitly archived
    const baseReportQuery: Record<string, any> = {
      created_at: { $lt: reportCutoff },
      status: { $in: ['COMPLETED', 'FAILED'] },
      is_archived: { $ne: true },
    };

    const candidates = await GeneratedReport.find(baseReportQuery);

    // Filter out reports linked to active incidents or forensic evidence
    const eligibleReports = candidates.filter((rep) => {
      // 1. Preserve reports generated for or filtered by active incidents
      const incIdParam = (rep.parameters as any)?.incident_id || (rep.parameters?.filters && (rep.parameters.filters as any).incident_id);
      if (incIdParam && activeIncidentStrings.has(String(incIdParam))) {
        return false;
      }

      // 2. Preserve reports referenced directly or by export file token in forensic evidence
      if (evidenceReportRefs.has(rep.report_id)) {
        return false;
      }
      if (rep.exports?.pdf?.storage_token && evidenceReportRefs.has(rep.exports.pdf.storage_token)) {
        return false;
      }
      if (rep.exports?.csv?.storage_token && evidenceReportRefs.has(rep.exports.csv.storage_token)) {
        return false;
      }
      if (rep.exports?.json?.storage_token && evidenceReportRefs.has(rep.exports.json.storage_token)) {
        return false;
      }

      return true;
    });

    const eligibleCount = eligibleReports.length;
    let purgedCount = 0;

    if (!dryRun && eligibleCount > 0) {
      const resolvedStorageDir = path.resolve(REPORT_STORAGE_DIR);

      for (const report of eligibleReports) {
        // Collect export tokens
        const tokens = [
          report.exports?.pdf?.storage_token,
          report.exports?.csv?.storage_token,
          report.exports?.json?.storage_token,
        ].filter(Boolean) as string[];

        // Safely unlink export files from disk
        for (const token of tokens) {
          try {
            // Defend against path traversal: sanitize token to base name and ensure it is strictly within storage dir
            const sanitized = path.basename(token);
            const targetFilePath = path.resolve(resolvedStorageDir, sanitized);

            if (targetFilePath.startsWith(resolvedStorageDir) && targetFilePath !== resolvedStorageDir) {
              if (fs.existsSync(targetFilePath)) {
                fs.unlinkSync(targetFilePath);
              }
            }
          } catch {
            // Handle missing files or filesystem quirks gracefully without halting DB purge
          }
        }

        // Remove the database record
        await GeneratedReport.deleteOne({ _id: (report as any)._id });
        purgedCount++;
      }
    }

    results.generated_reports = {
      eligible: eligibleCount,
      purged: purgedCount,
      cutoff: reportCutoff.toISOString(),
    };
  }

  if (!dryRun) {
    await recordAudit({
      actor: {
        user_id: actor.user_id,
        username: actor.username,
        role: actor.role,
        ip_address: actor.ip_address,
        user_agent: actor.user_agent,
      },
      action: 'RETENTION_PURGE_EXECUTED',
      target_resource: {
        collection_name: 'system_settings',
        resource_id: 'DATA_RETENTION_LIFECYCLE',
      },
      status: 'SUCCESS',
      metadata: {
        targets,
        summary: results,
        preserved_incident_events_count: preservedArray.length,
      },
    });
  }

  return {
    dryRun,
    executed_at: new Date().toISOString(),
    preserved_records_count: preservedArray.length,
    targets: results,
  };
}

// --------------------------------------------------------------------------
// 4. SYSTEM HEALTH & MONITORING
// --------------------------------------------------------------------------

export async function getSystemHealth() {
  const uptimeSeconds = Math.floor(process.uptime());
  const mem = process.memoryUsage();

  const isDbConnected = User.db && User.db.readyState === 1;

  // Collection document counts
  const [
    usersCount,
    rolesCount,
    eventsCount,
    alertsCount,
    incidentsCount,
    endpointsCount,
    agentsCount,
    auditsCount,
    playbooksCount,
  ] = await Promise.all([
    User.countDocuments().catch(() => 0),
    Role.countDocuments().catch(() => 0),
    SecurityEvent.countDocuments().catch(() => 0),
    Alert.countDocuments().catch(() => 0),
    Incident.countDocuments().catch(() => 0),
    Endpoint.countDocuments().catch(() => 0),
    Agent.countDocuments().catch(() => 0),
    AuditLog.countDocuments().catch(() => 0),
    ResponsePlaybook.countDocuments().catch(() => 0),
  ]);

  // Ping Python detection service with strict 2-second timeout
  const detectionUrl = env.DETECTION_SERVICE_URL || 'http://127.0.0.1:8000';
  let detectionStatus = 'UNKNOWN';
  let detectionLatencyMs = 0;
  let detectionError: string | null = null;

  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const res = await fetch(`${detectionUrl}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    detectionLatencyMs = Date.now() - startTime;

    if (res.ok) {
      detectionStatus = 'ONLINE';
    } else {
      detectionStatus = 'DEGRADED';
      detectionError = `Service returned HTTP ${res.status}`;
    }
  } catch (err: any) {
    detectionLatencyMs = Date.now() - startTime;
    detectionStatus = 'OFFLINE';
    detectionError = err.name === 'AbortError' ? 'Health check timed out (2000ms)' : err.message || 'Connection refused';
  }

  // Storage inspection for generated exports and reports
  let storageStats = {
    reports_directory_exists: false,
    file_count: 0,
    total_size_bytes: 0,
    total_size_mb: 0,
  };

  try {
    const reportsDir = REPORT_STORAGE_DIR;
    if (fs.existsSync(reportsDir)) {
      storageStats.reports_directory_exists = true;
      const files = fs.readdirSync(reportsDir);
      storageStats.file_count = files.length;
      let totalBytes = 0;
      for (const file of files) {
        try {
          const stat = fs.statSync(path.join(reportsDir, file));
          totalBytes += stat.size;
        } catch {
          // ignore individual file stat failure
        }
      }
      storageStats.total_size_bytes = totalBytes;
      storageStats.total_size_mb = Number((totalBytes / (1024 * 1024)).toFixed(2));
    }
  } catch {
    // ignore filesystem error
  }

  return {
    timestamp: new Date().toISOString(),
    api: {
      status: isDbConnected ? 'HEALTHY' : 'DEGRADED',
      uptime_seconds: uptimeSeconds,
      uptime_formatted: formatUptime(uptimeSeconds),
      node_version: process.version,
      environment: env.NODE_ENV,
      memory: {
        rss_mb: Number((mem.rss / (1024 * 1024)).toFixed(2)),
        heap_total_mb: Number((mem.heapTotal / (1024 * 1024)).toFixed(2)),
        heap_used_mb: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
        external_mb: Number((mem.external / (1024 * 1024)).toFixed(2)),
      },
    },
    database: {
      status: isDbConnected ? 'CONNECTED' : 'DISCONNECTED',
      name: User.db.name || 'sentinelx',
      host: User.db.host || 'localhost',
      collections: {
        users: usersCount,
        roles: rolesCount,
        security_events: eventsCount,
        alerts: alertsCount,
        incidents: incidentsCount,
        endpoints: endpointsCount,
        agents: agentsCount,
        audit_logs: auditsCount,
        response_playbooks: playbooksCount,
      },
    },
    detection_engine: {
      status: detectionStatus,
      latency_ms: detectionLatencyMs,
      endpoint: `${detectionUrl}/health`,
      error: detectionError,
    },
    storage: storageStats,
  };
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

// --------------------------------------------------------------------------
// 5. AUDIT LOG EXPLORER
// --------------------------------------------------------------------------

export async function listAuditLogs(params: ListAuditLogsParams = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const query: Record<string, any> = {};

  if (params.status) {
    query.status = params.status;
  }

  if (params.action && params.action.trim()) {
    query.action = params.action.trim();
  }

  if (params.resource && params.resource.trim()) {
    query['target_resource.collection_name'] = params.resource.trim();
  }

  if (params.actor && params.actor.trim()) {
    const term = params.actor.trim();
    const regex = createSafeRegExp(term, 'i');
    query.$or = [{ 'actor.username': regex }, { 'actor.ip_address': regex }];
  }

  if (params.start_date || params.end_date) {
    query.timestamp = {};
    if (params.start_date) {
      query.timestamp.$gte = new Date(params.start_date);
    }
    if (params.end_date) {
      query.timestamp.$lte = new Date(params.end_date);
    }
  }

  if (params.search && params.search.trim()) {
    const term = params.search.trim();
    const regex = createSafeRegExp(term, 'i');
    const searchConditions = [
      { 'actor.username': regex },
      { action: regex },
      { 'target_resource.collection_name': regex },
      { 'target_resource.resource_id': regex },
    ];
    if (query.$or) {
      query.$and = [{ $or: query.$or }, { $or: searchConditions }];
      delete query.$or;
    } else {
      query.$or = searchConditions;
    }
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(query).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(query),
  ]);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}
