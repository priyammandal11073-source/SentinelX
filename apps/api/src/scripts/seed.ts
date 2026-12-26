import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Role, RoleName, IPermission } from '../models/Role.js';
import { User } from '../models/User.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { recordAudit } from '../services/auditService.js';
import { seedComplianceBaselines } from '../services/complianceBaseline.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';
import { encryptSettingValue } from '../utils/crypto.js';
import { env } from '../config/env.js';
import { initializeIndexes } from './initIndexes.js';

interface RoleDefinition {
  name: RoleName;
  display_name: string;
  description: string;
  is_system_role: boolean;
  permissions: IPermission[];
}

export const INITIAL_ROLES: RoleDefinition[] = [
  {
    name: 'ADMIN',
    display_name: 'Platform Administrator',
    description: 'Complete administrative access across all system entities, rules, settings, and users.',
    is_system_role: true,
    permissions: [
      { module: 'alerts', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'incidents', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'events', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'rules', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'endpoints', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'agents', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'iocs', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'reports', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'compliance', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'users', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'settings', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'audit', actions: ['READ'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'playbooks', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'admin', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
    ],
  },
  {
    name: 'SOC_MANAGER',
    display_name: 'SOC Manager',
    description: 'Governance, rule approval, metric reviews, and operational incident oversight.',
    is_system_role: true,
    permissions: [
      { module: 'alerts', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE'] },
      { module: 'incidents', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE'] },
      { module: 'events', actions: ['READ'] },
      { module: 'rules', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE'] },
      { module: 'endpoints', actions: ['READ', 'UPDATE'] },
      { module: 'agents', actions: ['READ', 'UPDATE'] },
      { module: 'iocs', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE'] },
      { module: 'reports', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'compliance', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'users', actions: ['READ'] },
      { module: 'settings', actions: ['READ'] },
      { module: 'audit', actions: ['READ'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'admin', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'playbooks', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
    ],
  },
  {
    name: 'INCIDENT_RESPONDER',
    display_name: 'Incident Responder',
    description: 'Case investigation, evidence collection, and containment orchestration.',
    is_system_role: true,
    permissions: [
      { module: 'alerts', actions: ['READ', 'UPDATE'] },
      { module: 'incidents', actions: ['CREATE', 'READ', 'UPDATE'] },
      { module: 'events', actions: ['READ'] },
      { module: 'rules', actions: ['READ'] },
      { module: 'endpoints', actions: ['READ'] },
      { module: 'agents', actions: ['READ'] },
      { module: 'iocs', actions: ['CREATE', 'READ', 'UPDATE'] },
      { module: 'reports', actions: ['CREATE', 'READ', 'EXECUTE'] },
      { module: 'compliance', actions: ['READ'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'playbooks', actions: ['READ', 'UPDATE', 'EXECUTE'] },
    ],
  },
  {
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst (Tier 1/2)',
    description: 'Alert triage, log exploration, initial disposition, and IOC verification.',
    is_system_role: true,
    permissions: [
      { module: 'alerts', actions: ['READ', 'UPDATE'] },
      { module: 'incidents', actions: ['READ'] },
      { module: 'events', actions: ['READ'] },
      { module: 'rules', actions: ['READ'] },
      { module: 'endpoints', actions: ['READ'] },
      { module: 'agents', actions: ['READ'] },
      { module: 'iocs', actions: ['READ'] },
      { module: 'reports', actions: ['CREATE', 'READ', 'EXECUTE'] },
      { module: 'compliance', actions: ['READ'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'playbooks', actions: ['READ', 'EXECUTE'] },
    ],
  },
];

export const INITIAL_SETTINGS = [
  {
    key: 'system_organization_name',
    value: 'SentinelX SOC Operations',
    value_type: 'STRING' as const,
    category: 'GENERAL' as const,
    description: 'Enterprise organization name displayed on platform headers and generated reports.',
    is_sensitive: false,
  },
  {
    key: 'system_banner_message',
    value: 'UNAUTHORIZED ACCESS PROHIBITED - All activities are monitored and logged.',
    value_type: 'STRING' as const,
    category: 'GENERAL' as const,
    description: 'Security and compliance banner message displayed on user authentication.',
    is_sensitive: false,
  },
  {
    key: 'session_timeout_minutes',
    value: 60,
    value_type: 'NUMBER' as const,
    category: 'SECURITY' as const,
    description: 'Inactivity timeout duration before requiring analyst re-authentication (minutes).',
    is_sensitive: false,
  },
  {
    key: 'mfa_enforced',
    value: false,
    value_type: 'BOOLEAN' as const,
    category: 'SECURITY' as const,
    description: 'Enforce multi-factor authentication across all privileged SOC analyst roles.',
    is_sensitive: false,
  },
  {
    key: 'retention_days',
    value: 14,
    value_type: 'NUMBER' as const,
    category: 'RETENTION' as const,
    description: 'Automatic Time-To-Live (TTL) retention period for raw security events (in days).',
    is_sensitive: false,
  },
  {
    key: 'retention_days_audit',
    value: 90,
    value_type: 'NUMBER' as const,
    category: 'RETENTION' as const,
    description: 'Retention window for immutable administrative and security audit trail logs (days).',
    is_sensitive: false,
  },
  {
    key: 'retention_days_reports',
    value: 30,
    value_type: 'NUMBER' as const,
    category: 'RETENTION' as const,
    description: 'Retention period for generated executive and regulatory report files (days).',
    is_sensitive: false,
  },
  {
    key: 'agent_heartbeat_timeout_sec',
    value: 90,
    value_type: 'NUMBER' as const,
    category: 'AGENT' as const,
    description: 'Threshold period before an unresponsive agent is marked OFFLINE (seconds).',
    is_sensitive: false,
  },
  {
    key: 'rate_limit_per_agent',
    value: 100,
    value_type: 'NUMBER' as const,
    category: 'INGESTION' as const,
    description: 'Maximum event batches permitted per minute per agent key.',
    is_sensitive: false,
  },
  {
    key: 'detection_batch_interval_ms',
    value: 2000,
    value_type: 'NUMBER' as const,
    category: 'DETECTION' as const,
    description: 'Interval in milliseconds between detection engine rule evaluation batches.',
    is_sensitive: false,
  },
  {
    key: 'detection_api_key',
    value: env.INTERNAL_SERVICE_KEY,
    value_type: 'STRING' as const,
    category: 'DETECTION' as const,
    description: 'Internal shared authentication key for detection service pipeline communications.',
    is_sensitive: true,
  },
];

export async function runSeed(
  customAdminPassword?: string,
  customAdminUsername?: string,
  customAdminEmail?: string
): Promise<{ rolesSeeded: number; adminCreated: boolean; settingsSeeded: number }> {
  console.log('[Seed] Starting SentinelX database seeding...');

  // 1. Seed Roles & Permissions (Idempotent upsert)
  const roleDocs = new Map<RoleName, any>();
  for (const roleDef of INITIAL_ROLES) {
    const updatedRole = await Role.findOneAndUpdate(
      { name: roleDef.name },
      {
        $set: {
          display_name: roleDef.display_name,
          description: roleDef.description,
          is_system_role: roleDef.is_system_role,
          permissions: roleDef.permissions,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    roleDocs.set(roleDef.name, updatedRole);
  }
  console.log(`[Seed] Seeded ${roleDocs.size} RBAC roles.`);

  // 2. Seed Initial Administrator Account(s) (Idempotent, non-destructive)
  const adminRole = roleDocs.get('ADMIN');
  if (!adminRole) {
    throw new Error('Failed to find or create ADMIN role.');
  }

  const seedAdminUser = async (
    username: string,
    email: string,
    plainPassword: string,
    title: string
  ): Promise<boolean> => {
    const existing = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existing) {
      console.log(`[Seed] Administrator account '${existing.username}' already exists. Preserving existing record.`);
      return false;
    }

    const validation = validatePasswordStrength(plainPassword);
    if (!validation.isValid) {
      throw new Error(`Password complexity failed for '${username}': ${validation.message}`);
    }

    const passwordHash = await hashPassword(plainPassword);
    await User.create({
      username,
      email,
      password_hash: passwordHash,
      role_id: adminRole._id,
      status: 'ACTIVE',
      profile: {
        first_name: 'SentinelX',
        last_name: 'Administrator',
        title,
        department: 'Security Engineering',
      },
      security: {
        failed_login_attempts: 0,
        password_changed_at: new Date(),
      },
    });
    console.log(`[Seed] Administrator '${username}' (${email}) created successfully.`);
    return true;
  };

  let adminCreated = false;

  // Seed default 'admin' account only when an explicit password is provided via parameter or env
  const initialAdminPassword = customAdminPassword || env.ADMIN_INITIAL_PASSWORD;
  if (initialAdminPassword) {
    const defaultAdminCreated = await seedAdminUser(
      'admin',
      'admin@sentinelx.local',
      initialAdminPassword,
      'Platform Administrator'
    );
    if (defaultAdminCreated) adminCreated = true;
  } else {
    console.warn('[Seed] Skipping default admin creation: ADMIN_INITIAL_PASSWORD is not set.');
  }

  // Only seed an additional custom admin when explicitly configured via arguments or env (not accidentally mixed)
  const hasExplicitCustomArgs = Boolean(customAdminUsername);
  const customTargetUsername = hasExplicitCustomArgs
    ? customAdminUsername
    : !customAdminPassword && env.ADMIN_INITIAL_USERNAME && env.ADMIN_INITIAL_USERNAME !== 'admin'
      ? env.ADMIN_INITIAL_USERNAME
      : undefined;
  const customTargetEmail = hasExplicitCustomArgs
    ? customAdminEmail || `${customAdminUsername}@sentinelx.local`
    : env.ADMIN_INITIAL_EMAIL;
  const customTargetPassword = hasExplicitCustomArgs
    ? customAdminPassword || env.ADMIN_INITIAL_PASSWORD
    : env.ADMIN_INITIAL_PASSWORD;

  if (customTargetUsername && customTargetUsername !== 'admin' && customTargetPassword) {
    const customCreated = await seedAdminUser(
      customTargetUsername,
      customTargetEmail || `${customTargetUsername}@sentinelx.local`,
      customTargetPassword,
      'Lead Security Engineer'
    );
    if (customCreated) adminCreated = true;
  }

  // 3. Seed Default System Settings (non-destructive $setOnInsert so re-seeding never overwrites production values)
  for (const setting of INITIAL_SETTINGS) {
    const storedValue = setting.is_sensitive ? encryptSettingValue(String(setting.value)) : setting.value;
    await SystemSetting.findOneAndUpdate(
      { key: setting.key },
      {
        $setOnInsert: {
          key: setting.key,
          value: storedValue,
          value_type: setting.value_type,
          category: setting.category,
          description: setting.description,
          is_sensitive: setting.is_sensitive,
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }
  console.log(`[Seed] Seeded ${INITIAL_SETTINGS.length} system settings.`);

  // 4. Seed Baseline Compliance Controls (NIST CSF, CIS, ISO 27001)
  const complianceSeeded = await seedComplianceBaselines();
  console.log(`[Seed] Seeded ${complianceSeeded} new baseline compliance mappings.`);

  // 5. Build and Synchronize All Schema Indexes
  await initializeIndexes();

  // 6. Record Audit Log
  await recordAudit({
    actor: {
      username: 'SYSTEM_SEEDER',
      role: 'ADMIN',
      ip_address: '127.0.0.1',
      user_agent: 'SentinelX Seed CLI',
    },
    action: 'SYSTEM_DATABASE_SEEDED',
    target_resource: { collection_name: 'roles_permissions', resource_id: 'ALL' },
    status: 'SUCCESS',
    metadata: {
      roles_count: INITIAL_ROLES.length,
      settings_count: INITIAL_SETTINGS.length,
      compliance_controls_seeded: complianceSeeded,
      admin_account_created: adminCreated,
    },
  });

  console.log('[Seed] Database seeding completed successfully.');
  return { rolesSeeded: roleDocs.size, adminCreated, settingsSeeded: INITIAL_SETTINGS.length };
}

// Direct CLI execution
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  (async () => {
    try {
      await connectDatabase();
      await runSeed();
      await disconnectDatabase();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Fatal seeding error:', err);
      await disconnectDatabase().catch(() => {});
      process.exit(1);
    }
  })();
}

