/**
 * SentinelX MongoDB Initialization Script
 *
 * Runs automatically upon first container startup when the data volume is empty.
 * Provisions a least-privilege application user (readWrite only) on the target database.
 */

const targetDbName = process.env.MONGO_INITDB_DATABASE || 'sentinelx';
const appUser = process.env.MONGO_APP_USERNAME || 'sentinelx_app';
const appPassword = process.env.MONGO_APP_PASSWORD || process.env.MONGO_INITDB_ROOT_PASSWORD;

if (!appPassword) {
  throw new Error('[MongoDB Init] MONGO_APP_PASSWORD or MONGO_INITDB_ROOT_PASSWORD must be set.');
}

print(`[MongoDB Init] Initializing SentinelX database: ${targetDbName}...`);

const dbTarget = db.getSiblingDB(targetDbName);

// Create least-privilege application-specific user (readWrite only — no dbAdmin/root roles)
try {
  dbTarget.createUser({
    user: appUser,
    pwd: appPassword,
    roles: [
      { role: 'readWrite', db: targetDbName },
    ],
  });
  print(`[MongoDB Init] Least-privilege application user '${appUser}' provisioned on '${targetDbName}'.`);
} catch (err) {
  print(`[MongoDB Init] User '${appUser}' may already exist: ${err.message}`);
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
