/**
 * SentinelX MongoDB Initialization Script
 *
 * Runs automatically upon first container startup when the data volume is empty.
 */

const targetDbName = process.env.MONGO_INITDB_DATABASE || 'sentinelx';
const adminUser = process.env.MONGO_INITDB_ROOT_USERNAME || 'sentinelx_admin';
const adminPassword = process.env.MONGO_INITDB_ROOT_PASSWORD || 'sentinelx_dev_password_change_me';

print(`[MongoDB Init] Initializing SentinelX database: ${targetDbName}...`);

const dbTarget = db.getSiblingDB(targetDbName);

// Create application-specific user with readWrite privileges on target DB
try {
  dbTarget.createUser({
    user: adminUser,
    pwd: adminPassword,
    roles: [
      { role: 'readWrite', db: targetDbName },
      { role: 'dbAdmin', db: targetDbName },
    ],
  });
  print(`[MongoDB Init] Application user '${adminUser}' provisioned successfully on '${targetDbName}'.`);
} catch (err) {
  print(`[MongoDB Init] User '${adminUser}' may already exist or root account was used: ${err.message}`);
}

// Ensure initial collections exist for deterministic bootstrapping
const collections = [
  'roles_permissions',
  'users',
  'refresh_tokens',
  'audit_logs',
  'endpoints',
  'agents',
  'enrollment_tokens',
  'log_sources',
  'security_events',
  'system_settings',
  'detection_rules',
  'alerts',
  'incidents',
  'threat_indicators',
  'threat_feeds',
  'threat_hunt_queries',
  'investigation_evidence',
  'investigation_findings',
  'response_playbooks',
  'playbook_executions',
  'generated_reports',
  'compliance_mappings',
  'threat_intel_match_logs',
];

for (const coll of collections) {
  if (!dbTarget.getCollectionNames().includes(coll)) {
    dbTarget.createCollection(coll);
    print(`[MongoDB Init]  + Initialized collection: ${coll}`);
  }
}

print('[MongoDB Init] Database initialization complete.');
