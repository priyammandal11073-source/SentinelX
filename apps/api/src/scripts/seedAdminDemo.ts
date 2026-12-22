import crypto from 'crypto';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Role, IPermission } from '../models/Role.js';
import { User, UserStatus } from '../models/User.js';
import { hashPassword } from '../utils/password.js';
import { recordAudit } from '../services/auditService.js';

interface CustomRoleSpec {
  name: string;
  display_name: string;
  description: string;
  permissions: IPermission[];
}

const CUSTOM_ROLES: CustomRoleSpec[] = [
  {
    name: 'THREAT_HUNTER',
    display_name: 'Threat Hunter',
    description: 'Proactive hypothesis-driven hunting across telemetry, IOCs, detection rules, and MITRE coverage.',
    permissions: [
      { module: 'dashboard', actions: ['READ'] },
      { module: 'events', actions: ['READ', 'EXECUTE'] },
      { module: 'alerts', actions: ['READ', 'UPDATE'] },
      { module: 'incidents', actions: ['READ'] },
      { module: 'rules', actions: ['CREATE', 'READ', 'UPDATE'] },
      { module: 'endpoints', actions: ['READ'] },
      { module: 'agents', actions: ['READ'] },
      { module: 'iocs', actions: ['CREATE', 'READ', 'UPDATE'] },
      { module: 'reports', actions: ['CREATE', 'READ'] },
    ],
  },
  {
    name: 'COMPLIANCE_AUDITOR',
    display_name: 'Compliance Auditor',
    description: 'Read-only oversight of audit logs, compliance mappings, security settings, and executive reports.',
    permissions: [
      { module: 'dashboard', actions: ['READ'] },
      { module: 'compliance', actions: ['READ', 'EXECUTE'] },
      { module: 'reports', actions: ['READ', 'EXECUTE'] },
      { module: 'audit', actions: ['READ'] },
      { module: 'settings', actions: ['READ'] },
      { module: 'users', actions: ['READ'] },
    ],
  },
  {
    name: 'JUNIOR_ANALYST',
    display_name: 'Junior Analyst (Read-Only)',
    description: 'Tier 1 observation role with read-only visibility across dashboards, alerts, events, and endpoints.',
    permissions: [
      { module: 'dashboard', actions: ['READ'] },
      { module: 'alerts', actions: ['READ'] },
      { module: 'events', actions: ['READ'] },
      { module: 'endpoints', actions: ['READ'] },
      { module: 'iocs', actions: ['READ'] },
    ],
  },
];

interface DemoUserSpec {
  username: string;
  email: string;
  roleName: string;
  status: UserStatus;
  first_name: string;
  last_name: string;
  title: string;
  department: string;
  failed_login_attempts?: number;
  lockout_until?: Date;
}

const DEMO_USERS: DemoUserSpec[] = [
  {
    username: 'ananya_sen',
    email: 'ananya.sen@sentinelx.local',
    roleName: 'SOC_MANAGER',
    status: 'ACTIVE',
    first_name: 'Ananya',
    last_name: 'Sen',
    title: 'SOC Operations Manager',
    department: 'Security Operations',
  },
  {
    username: 'rohan_kapoor',
    email: 'rohan.kapoor@sentinelx.local',
    roleName: 'INCIDENT_RESPONDER',
    status: 'ACTIVE',
    first_name: 'Rohan',
    last_name: 'Kapoor',
    title: 'Senior Incident Responder',
    department: 'Incident Response',
  },
  {
    username: 'meera_nair',
    email: 'meera.nair@sentinelx.local',
    roleName: 'INCIDENT_RESPONDER',
    status: 'ACTIVE',
    first_name: 'Meera',
    last_name: 'Nair',
    title: 'Digital Forensics Lead',
    department: 'DFIR & Threat Analysis',
  },
  {
    username: 'vikram_das',
    email: 'vikram.das@sentinelx.local',
    roleName: 'THREAT_HUNTER',
    status: 'ACTIVE',
    first_name: 'Vikram',
    last_name: 'Das',
    title: 'Lead Threat Hunter',
    department: 'Threat Intelligence',
  },
  {
    username: 'kavya_iyer',
    email: 'kavya.iyer@sentinelx.local',
    roleName: 'SECURITY_ANALYST',
    status: 'ACTIVE',
    first_name: 'Kavya',
    last_name: 'Iyer',
    title: 'Tier 2 SOC Analyst',
    department: 'Security Operations',
  },
  {
    username: 'arjun_bose',
    email: 'arjun.bose@sentinelx.local',
    roleName: 'COMPLIANCE_AUDITOR',
    status: 'PENDING_SETUP',
    first_name: 'Arjun',
    last_name: 'Bose',
    title: 'Governance & Compliance Auditor',
    department: 'Risk & Compliance',
  },
  {
    username: 'neha_verma',
    email: 'neha.verma@sentinelx.local',
    roleName: 'JUNIOR_ANALYST',
    status: 'LOCKED',
    first_name: 'Neha',
    last_name: 'Verma',
    title: 'Tier 1 SOC Analyst',
    department: 'Security Operations',
    failed_login_attempts: 5,
    lockout_until: new Date(Date.now() + 30 * 60 * 1000),
  },
  {
    username: 'siddharth_roy',
    email: 'siddharth.roy@sentinelx.local',
    roleName: 'SECURITY_ANALYST',
    status: 'SUSPENDED',
    first_name: 'Siddharth',
    last_name: 'Roy',
    title: 'Former Shift Analyst',
    department: 'Security Operations',
  },
];

async function runAdminDemoSeed(): Promise<void> {
  console.log('[AdminDemoSeed] Seeding Administration Portal sample dataset...');

  // 1. Ensure custom RBAC roles exist
  const roleMap = new Map<string, string>();
  const existingRoles = await Role.find();
  for (const r of existingRoles) {
    roleMap.set(r.name, String(r._id));
  }

  let rolesCreated = 0;
  for (const spec of CUSTOM_ROLES) {
    const existing = await Role.findOne({ name: spec.name });
    if (existing) {
      roleMap.set(existing.name, String(existing._id));
      continue;
    }
    const created = await Role.create({
      name: spec.name,
      display_name: spec.display_name,
      description: spec.description,
      is_system_role: false,
      permissions: spec.permissions,
    });
    roleMap.set(created.name, String(created._id));
    rolesCreated++;
  }

  // 2. Locate primary admin (priyam11073) and ensure profile fields are populated
  const primaryAdmin =
    (await User.findOne({ username: 'priyam11073' })) ||
    (await User.findOne({ username: 'admin' }));

  if (primaryAdmin && primaryAdmin.username === 'priyam11073') {
    let changed = false;
    if (!primaryAdmin.profile?.first_name || primaryAdmin.profile.first_name === 'System') {
      primaryAdmin.profile.first_name = 'Priyam';
      changed = true;
    }
    if (!primaryAdmin.profile?.last_name || primaryAdmin.profile.last_name === 'Administrator') {
      primaryAdmin.profile.last_name = 'Mandal';
      changed = true;
    }
    if (!primaryAdmin.profile?.title) {
      primaryAdmin.profile.title = 'Platform Administrator';
      changed = true;
    }
    if (!primaryAdmin.profile?.department) {
      primaryAdmin.profile.department = 'Security Operations';
      changed = true;
    }
    if (changed) {
      await primaryAdmin.save();
    }
  }

  // 3. Seed sample SOC team users (with random strong password hashes; never hardcoded)
  const envDemoPass = process.env.DEMO_USER_PASSWORD;
  let usersCreated = 0;
  for (const spec of DEMO_USERS) {
    const existing = await User.findOne({
      $or: [{ username: spec.username }, { email: spec.email }],
    });
    if (existing) continue;

    const roleId = roleMap.get(spec.roleName) || roleMap.get('SECURITY_ANALYST');
    if (!roleId) {
      throw new Error(`Role '${spec.roleName}' not found. Run 'npm run db:seed' first.`);
    }

    const generatedSecret =
      envDemoPass && envDemoPass.length >= 12
        ? envDemoPass
        : `${crypto.randomBytes(16).toString('base64url')}!A9`;
    const passwordHash = await hashPassword(generatedSecret);

    await User.create({
      username: spec.username,
      email: spec.email,
      password_hash: passwordHash,
      role_id: roleId,
      status: spec.status,
      profile: {
        first_name: spec.first_name,
        last_name: spec.last_name,
        title: spec.title,
        department: spec.department,
      },
      security: {
        failed_login_attempts: spec.failed_login_attempts ?? 0,
        lockout_until: spec.lockout_until,
        password_changed_at: new Date(),
      },
      mfa: {
        enabled: false,
        recovery_codes: [],
      },
      oauth_providers: [],
    });
    usersCreated++;
  }

  // 4. Record representative Administration audit events (idempotent)
  const actorId = primaryAdmin ? String(primaryAdmin._id) : null;
  const actorName = primaryAdmin?.username || 'system';
  const { AuditLog } = await import('../models/AuditLog.js');
  const existingDemoAudits = await AuditLog.countDocuments({ 'metadata.seed': 'admin-demo' });
  if (existingDemoAudits === 0) {
    const auditEvents = [
      {
        action: 'ROLE_CREATED',
        collection_name: 'roles_permissions',
        resource_id: 'THREAT_HUNTER',
        status: 'SUCCESS' as const,
        metadata: { display_name: 'Threat Hunter', is_system_role: false, seed: 'admin-demo' },
      },
      {
        action: 'ROLE_CREATED',
        collection_name: 'roles_permissions',
        resource_id: 'COMPLIANCE_AUDITOR',
        status: 'SUCCESS' as const,
        metadata: { display_name: 'Compliance Auditor', is_system_role: false, seed: 'admin-demo' },
      },
      {
        action: 'USER_PROVISIONED',
        collection_name: 'users',
        resource_id: 'ananya_sen',
        status: 'SUCCESS' as const,
        metadata: { role: 'SOC_MANAGER', department: 'Security Operations', seed: 'admin-demo' },
      },
      {
        action: 'USER_PROVISIONED',
        collection_name: 'users',
        resource_id: 'rohan_kapoor',
        status: 'SUCCESS' as const,
        metadata: { role: 'INCIDENT_RESPONDER', department: 'Incident Response', seed: 'admin-demo' },
      },
      {
        action: 'ACCOUNT_LOCKED',
        collection_name: 'users',
        resource_id: 'neha_verma',
        status: 'FAILURE' as const,
        metadata: { reason: 'Exceeded 5 failed login attempts', seed: 'admin-demo' },
      },
      {
        action: 'ACCOUNT_SUSPENDED',
        collection_name: 'users',
        resource_id: 'siddharth_roy',
        status: 'SUCCESS' as const,
        metadata: { reason: 'Shift offboarding review', seed: 'admin-demo' },
      },
      {
        action: 'ADMIN_DEMO_SEED_COMPLETED',
        collection_name: 'system_settings',
        resource_id: 'admin-portal',
        status: 'SUCCESS' as const,
        metadata: { roles_created: rolesCreated, users_created: usersCreated, seed: 'admin-demo' },
      },
    ];

    for (const evt of auditEvents) {
      await recordAudit({
        actor: {
          user_id: actorId,
          username: actorName,
          role: 'ADMIN',
          ip_address: '127.0.0.1',
          user_agent: 'SentinelX Admin Demo Seeder',
        },
        action: evt.action,
        target_resource: {
          collection_name: evt.collection_name,
          resource_id: evt.resource_id,
        },
        status: evt.status,
        metadata: evt.metadata,
      });
    }
  }

  console.log('[AdminDemoSeed] Done!', {
    roles_created: rolesCreated,
    users_created: usersCreated,
    total_roles: await Role.countDocuments(),
    total_users: await User.countDocuments(),
  });
}

(async () => {
  try {
    await connectDatabase();
    await runAdminDemoSeed();
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('[AdminDemoSeed] Error:', err);
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  }
})();
