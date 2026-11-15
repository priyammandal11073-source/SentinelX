import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Role, RoleName, IPermission } from '../models/Role.js';
import { User } from '../models/User.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { recordAudit } from '../services/auditService.js';
import { seedComplianceBaselines } from '../services/complianceBaseline.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';
import { env } from '../config/env.js';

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
    key: 'retention_days',
    value: 14,
    category: 'RETENTION' as const,
    description: 'Automatic Time-To-Live (TTL) retention period for raw security events (in days).',
  },
  {
    key: 'agent_heartbeat_timeout_sec',
    value: 90,
    category: 'AGENT' as const,
    description: 'Threshold period before an unresponsive agent is marked OFFLINE (seconds).',
  },
  {
    key: 'rate_limit_per_agent',
    value: 100,
    category: 'INGESTION' as const,
    description: 'Maximum event batches permitted per minute per agent key.',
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

  // Always seed default 'admin' account for development / platform administration
  const defaultAdminCreated = await seedAdminUser(
    'admin',
    'admin@sentinelx.local',
    customAdminPassword || 'AdminP@ssw0rd2026!',
    'Platform Administrator'
  );
  if (defaultAdminCreated) adminCreated = true;

  // If custom or environment admin username is configured and distinct, seed that as well
  const envUsername = customAdminUsername || env.ADMIN_INITIAL_USERNAME;
  const envEmail = customAdminEmail || env.ADMIN_INITIAL_EMAIL;
  const envPassword = customAdminPassword || env.ADMIN_INITIAL_PASSWORD;

  if (envUsername && envUsername !== 'admin' && envPassword) {
    const customCreated = await seedAdminUser(
      envUsername,
      envEmail || `${envUsername}@sentinelx.local`,
      envPassword,
      'Lead Security Engineer'
    );
    if (customCreated) adminCreated = true;
  }

  // 3. Seed Default System Settings
  for (const setting of INITIAL_SETTINGS) {
    await SystemSetting.findOneAndUpdate(
      { key: setting.key },
      {
        $set: {
          value: setting.value,
          category: setting.category,
          description: setting.description,
          updated_at: new Date(),
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }
  console.log(`[Seed] Seeded ${INITIAL_SETTINGS.length} system settings.`);

  // 4. Seed Baseline Compliance Controls (NIST CSF, CIS, ISO 27001)
  const complianceSeeded = await seedComplianceBaselines();
  console.log(`[Seed] Seeded ${complianceSeeded} new baseline compliance mappings.`);

  // 5. Record Audit Log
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

