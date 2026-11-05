# SentinelX — Database Design & Data Retention Strategy

## 1. Database Philosophy & Schema Architecture

SentinelX uses **MongoDB 7.0+** as its primary persistence layer. In cybersecurity systems, security event telemetry is inherently polymorphic and high-volume: a Windows logon event (Event ID 4624) contains authentication packages, logon types, and workstation names, whereas a process creation event (Event ID 4688) contains hashes, command-line arguments, and parent process trees.

MongoDB's flexible BSON document model allows storing normalized, nested telemetry without the schema-locking overhead of relational databases, while still enforcing schema integrity through application-level validators (Mongoose and Zod).

```mermaid
erDiagram
    USERS ||--o{ AUDIT_LOGS : performs
    USERS ||--o{ ALERTS : triaged_by
    USERS ||--o{ INCIDENTS : assigned_to
    AGENTS ||--o{ SECURITY_EVENTS : collects
    DETECTION_RULES ||--o{ ALERTS : triggers
    SECURITY_EVENTS ||--o{ ALERTS : triggers
    ALERTS }o--o{ INCIDENTS : grouped_into
    IOCS ||--o{ ALERTS : correlates
```

---

## 2. Detailed Collection Schemas

### 2.1 Collection: `users`
Stores analyst and administrator identity records, credentials, and RBAC roles.

```typescript
interface UserDocument {
  _id: ObjectId;
  username: string;               // Unique, alphanumeric, indexed
  email: string;                  // Unique, lowercased, indexed
  password_hash: string;          // Argon2id or bcrypt hash
  role: 'ADMIN' | 'SOC_MANAGER' | 'INCIDENT_RESPONDER' | 'SECURITY_ANALYST';
  status: 'ACTIVE' | 'SUSPENDED' | 'PASSWORD_EXPIRED';
  profile: {
    first_name: string;
    last_name: string;
    phone?: string;
  };
  security: {
    failed_login_attempts: number;
    lockout_until?: Date;
    password_changed_at: Date;
    refresh_token_hash?: string;
  };
  created_at: Date;
  updated_at: Date;
}
```

### 2.2 Collection: `agents`
Stores inventory, registration metadata, and telemetry health for monitored endpoints.

```typescript
interface AgentDocument {
  _id: ObjectId;
  agent_id: string;               // Unique UUIDv4 (e.g., 'agt_9b1deb4d3b7d459...')
  hostname: string;               // e.g., 'DESKTOP-WIN11PRO'
  os: {
    platform: 'windows' | 'linux';
    version: string;              // e.g., '10.0.22631'
    build: string;
    arch: 'x64' | 'arm64';
  };
  network: {
    primary_ip: string;           // e.g., '192.168.1.150'
    mac_address: string;
  };
  agent_version: string;          // e.g., '1.0.0'
  status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'REVOKED';
  auth: {
    api_key_hash: string;         // SHA-256 hash of agent API key
    enrollment_token_used: string;
  };
  telemetry_stats: {
    total_events_sent: number;
    last_event_timestamp?: Date;
    queue_depth: number;
    cpu_percent: number;
    ram_percent: number;
  };
  last_heartbeat_at: Date;        // Indexed for offline detection
  created_at: Date;
  updated_at: Date;
}
```

### 2.3 Collection: `security_events`
Stores normalized security events collected from endpoints. Designed to mirror ECS (Elastic Common Schema) principles.

```typescript
interface SecurityEventDocument {
  _id: ObjectId;
  "@timestamp": Date;             // Standard event occurrence time (ISO-8601, indexed)
  received_at: Date;              // Ingestion gateway receive time
  agent_id: string;               // Foreign reference to agents.agent_id
  event: {
    code: number;                 // e.g., 4624, 4625, 4688
    action: string;               // e.g., 'logon-failed', 'process-created'
    provider: string;             // e.g., 'Microsoft-Windows-Security-Auditing'
    severity_level: 'INFORMATIONAL' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    category: 'authentication' | 'process' | 'network' | 'privilege' | 'system';
  };
  host: {
    hostname: string;
    ip: string;
    os: string;
  };
  user?: {
    name?: string;                // e.g., 'Administrator'
    domain?: string;              // e.g., 'WORKGROUP'
    sid?: string;
    logon_type?: number;          // e.g., 2 (Interactive), 3 (Network), 10 (RemoteInteractive)
  };
  process?: {
    name?: string;                // e.g., 'powershell.exe'
    path?: string;                // e.g., 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
    command_line?: string;        // e.g., 'powershell.exe -ExecutionPolicy Bypass -enc ...'
    pid?: number;
    parent_name?: string;         // e.g., 'winword.exe'
    parent_pid?: number;
    hash_sha256?: string;
  };
  network?: {
    source_ip?: string;
    source_port?: number;
    destination_ip?: string;
    destination_port?: number;
    protocol?: string;
  };
  raw: Record<string, any>;       // Unmodified raw Windows XML/Dict event payload
  tags: string[];                 // e.g., ['windows', 'security', 'logon']
}
```

### 2.4 Collection: `detection_rules`
Stores declarative detection logic, criteria, and MITRE ATT&CK taxonomy.

```typescript
interface DetectionRuleDocument {
  _id: ObjectId;
  rule_id: string;                // Unique slug (e.g., 'win-suspicious-powershell-enc')
  title: string;                  // e.g., 'Suspicious Encoded PowerShell Execution'
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  status: 'ACTIVE' | 'DISABLED' | 'TESTING';
  mitre: {
    tactics: string[];            // e.g., ['Execution', 'Defense Evasion']
    techniques: string[];         // e.g., ['T1059.001', 'T1027']
  };
  logic: {
    type: 'single_event' | 'threshold_window';
    filter: Record<string, any>;  // MongoDB/Sigma style filter expression
    window_seconds?: number;      // e.g., 60 for threshold
    threshold_count?: number;     // e.g., 5 matches within window
    group_by?: string[];          // e.g., ['user.name', 'host.hostname']
  };
  false_positives: string[];      // Known benign administrative behavior
  author: string;
  version: number;
  created_at: Date;
  updated_at: Date;
}
```

### 2.5 Collection: `alerts`
Stores security alerts synthesized by the detection engine upon rule matches or IOC correlations.

```typescript
interface AlertDocument {
  _id: ObjectId;
  alert_id: string;               // Unique slug (e.g., 'alt_178492048201')
  rule_id: string;                // Reference to detection_rules.rule_id
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  status: 'NEW' | 'ACKNOWLEDGED' | 'UNDER_INVESTIGATION' | 'CONFIRMED_TRUE_POSITIVE' | 'CLOSED_FALSE_POSITIVE' | 'ESCALATED';
  agent_id: string;
  host: {
    hostname: string;
    ip: string;
  };
  user?: string;
  mitre: {
    tactics: string[];
    techniques: string[];
  };
  trigger_event_ids: ObjectId[];  // References to security_events._id
  trigger_summary: string;
  assigned_to?: ObjectId;         // Reference to users._id
  incident_id?: ObjectId;         // Optional reference to incidents._id if escalated
  triage_notes: Array<{
    author_id: ObjectId;
    note: string;
    timestamp: Date;
  }>;
  created_at: Date;               // Alert generation timestamp
  updated_at: Date;
}
```

### 2.6 Collection: `incidents`
Stores multi-alert, multi-event investigative security cases.

```typescript
interface IncidentDocument {
  _id: ObjectId;
  incident_id: string;            // Unique human-readable (e.g., 'INC-2026-0001')
  title: string;
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'OPEN' | 'INVESTIGATING' | 'CONTAINMENT' | 'ERADICATION' | 'RECOVERY' | 'CLOSED_RESOLVED' | 'CLOSED_UNRESOLVED';
  lead_responder: ObjectId;       // Reference to users._id
  contributor_ids: ObjectId[];
  linked_alerts: ObjectId[];      // Array of alerts._id
  timeline_events: Array<{
    timestamp: Date;
    title: string;
    description: string;
    event_type: 'ALERT' | 'NOTE' | 'EVIDENCE' | 'ACTION' | 'STATUS_CHANGE';
    actor_id?: ObjectId;
  }>;
  evidence: Array<{
    type: 'EVENT' | 'HASH' | 'IP' | 'FILE' | 'SCREENSHOT';
    value: string;
    description: string;
    added_at: Date;
  }>;
  remediation_notes?: string;
  sla: {
    target_containment_at: Date;
    resolved_at?: Date;
  };
  created_at: Date;
  updated_at: Date;
}
```

### 2.7 Collection: `iocs`
Stores threat indicators for real-time and retrospective threat intelligence matching.

```typescript
interface IOCDocument {
  _id: ObjectId;
  indicator_value: string;        // Normalized value (e.g., '198.51.100.4', 'evil-domain.com', SHA256)
  type: 'IPV4' | 'IPV6' | 'DOMAIN' | 'URL' | 'MD5' | 'SHA1' | 'SHA256';
  threat_type: 'C2' | 'MALWARE' | 'PHISHING' | 'RANSOMWARE' | 'SUSPICIOUS';
  confidence: number;             // 0 to 100
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  description: string;
  source: string;                 // e.g., 'Internal Investigation', 'AlienVault OTX', 'ThreatFeed'
  tags: string[];
  is_active: boolean;
  expires_at?: Date;
  created_at: Date;
  updated_at: Date;
}
```

### 2.8 Collection: `audit_logs`
Stores immutable compliance and security audit trails of all system interactions.

```typescript
interface AuditLogDocument {
  _id: ObjectId;
  actor: {
    user_id?: ObjectId;           // Null for automated agent/system actions
    username: string;
    role?: string;
    ip_address: string;
    user_agent?: string;
  };
  action: string;                 // e.g., 'USER_LOGIN', 'RULE_UPDATE', 'ALERT_STATUS_CHANGE', 'INCIDENT_CREATE'
  target_resource: {
    collection_name: string;
    resource_id: string;
  };
  status: 'SUCCESS' | 'FAILURE';
  details?: Record<string, any>;  // Diff or metadata of the operation
  timestamp: Date;                // Indexed
}
```

### 2.9 Collection: `system_settings`
Stores platform-level configuration parameters.

```typescript
interface SystemSettingDocument {
  _id: ObjectId;
  key: string;                    // e.g., 'retention_policy_days', 'agent_heartbeat_timeout_sec'
  value: any;
  description: string;
  updated_by: ObjectId;
  updated_at: Date;
}
```

---

## 3. Database Indexing Strategy

To guarantee sub-second search and dashboard rendering times on a standard local workstation, the following compound, unique, and TTL indexes are established:

| Collection | Index Fields | Index Type | Purpose / Query Optimization |
|---|---|---|---|
| `security_events` | `{"@timestamp": -1}` | Single Field | Chronological event listings. |
| `security_events` | `{"@timestamp": -1, "event.code": 1}` | Compound | Fast filtering by Event ID over time windows. |
| `security_events` | `{"@timestamp": -1, "host.hostname": 1}` | Compound | Per-host event telemetry inspection. |
| `security_events` | `{"@timestamp": -1, "user.name": 1}` | Compound | User behavior and logon tracking. |
| `security_events` | `{"received_at": 1}` | **TTL Index** | Automatically purge events older than retention period (e.g. 14 days). |
| `agents` | `{"agent_id": 1}` | Unique | Rapid agent lookup during ingestion/heartbeats. |
| `agents` | `{"last_heartbeat_at": -1, "status": 1}` | Compound | Dashboard agent online/offline calculation. |
| `alerts` | `{"created_at": -1, "status": 1}` | Compound | Alert queue filtering by active status. |
| `alerts` | `{"severity": 1, "status": 1}` | Compound | Dashboard metric rollups and SLA counters. |
| `alerts` | `{"rule_id": 1, "created_at": -1}` | Compound | Rule efficacy and alert volume tracking. |
| `incidents` | `{"status": 1, "created_at": -1}` | Compound | Incident list rendering by operational state. |
| `incidents` | `{"incident_id": 1}` | Unique | Human-readable case identifier lookup. |
| `iocs` | `{"indicator_value": 1, "is_active": 1}` | Compound Unique | Sub-millisecond IOC lookup during detection. |
| `users` | `{"email": 1}` / `{"username": 1}` | Unique | Authentication lookups. |
| `audit_logs` | `{"timestamp": -1, "action": 1}` | Compound | Fast compliance audit queries. |

---

## 4. Storage Volume & Data Retention Strategy

### 4.1 Local Development Volume Estimation
For a single monitored Windows 11 host generating security logs:
- Average baseline events per hour: ~300 to 1,000 events (Logons, Service starts, background process checks).
- Average event document size: ~1.2 KB (including normalized fields + raw XML).
- Daily volume: $\sim 20,000 \text{ events/day} \times 1.2 \text{ KB} \approx 24 \text{ MB/day}$.
- 14-day retention requirement: $\sim 336 \text{ MB}$.
- 30-day retention requirement: $\sim 720 \text{ MB}$.

This footprint is extremely lightweight, easily running inside local MongoDB Community Server on Windows 11 without memory or disk pressure.

### 4.2 Automated TTL Retention Policy
To prevent uncontrolled disk growth during continuous local testing, a MongoDB Time-To-Live (TTL) index is applied directly to the `security_events` collection:

```javascript
// Automatically delete raw events older than 14 days (1,209,600 seconds)
db.security_events.createIndex(
  { "received_at": 1 },
  { expireAfterSeconds: 1209600 }
);
```

*Note:* High-value security records (`alerts`, `incidents`, `audit_logs`, and `iocs`) are **never** automatically purged via TTL; they remain preserved permanently unless manually archived by an Administrator.

