# SentinelX — Database Design & Data Models Specification

## 1. Database Overview & Design Principles

SentinelX utilizes **MongoDB 7.0+ Community Server** as its primary document database, provisioned locally via Docker Compose (`docker-compose.db.yml`) with persistent named volumes and managed in Node.js via **Mongoose ODM**. 

Security telemetry and operations data require a balanced schema design:
1. **Polymorphic Flexibility with Validation:** Telemetry documents (e.g., Windows Event Logs vs. Linux Audit events) require schema flexibility, yet critical fields must be strictly typed and validated at both Mongoose and Zod levels.
2. **Normalized Operational Entities with Embedding for Performance:** Relational entities with independent lifecycles (Users, Agents, Incidents, Alerts, Rules) are stored in dedicated collections and linked via `ObjectId` references. Subordinate, immutable, or frequently co-queried entities (triage notes, evidence items, hardware network details) are embedded directly within parent documents.
3. **Compound & Query-Driven Indexing:** Indexes are designed specifically to support SOC dashboard aggregations, real-time alert triage, and sub-second multi-attribute filtering in the Event Explorer.
4. **Configurable TTL Retention:** Ephemeral security telemetry is expired automatically through MongoDB native Time-To-Live (TTL) indexes using a proposed configurable default of 14 days, while high-value security artifacts (alerts, incidents, evidence, audit logs) remain permanent.

```mermaid
erDiagram
    USERS ||--o{ AUDIT_LOGS : generates
    USERS ||--o{ ALERTS : triages
    USERS ||--o{ INCIDENTS : assigned_to
    ENDPOINTS ||--o{ AGENTS : hosts
    AGENTS ||--o{ LOG_SOURCES : configures
    AGENTS ||--o{ SECURITY_EVENTS : collects
    LOG_SOURCES ||--o{ SECURITY_EVENTS : categorizes
    DETECTION_RULES ||--o{ ALERTS : triggers
    MITRE_TECHNIQUES ||--o{ DETECTION_RULES : maps_to
    SECURITY_EVENTS ||--o{ ALERTS : triggers
    ALERTS }o--o{ INCIDENTS : associates_with
    INCIDENTS ||--o{ INCIDENT_TIMELINES : tracks
    THREAT_INTEL_SOURCES ||--o{ IOCS : provides
    IOCS ||--o{ ALERTS : matches
    USERS ||--o{ REPORTS : generates
```

---

## 2. Comprehensive Collection Specifications

### 2.1 Collection: `users`
- **Purpose:** Stores analyst, responder, and administrator accounts, credential hashes, security states, and profile details.
- **Mongoose Schema & Types:**
  ```typescript
  interface IUser {
    _id: Types.ObjectId;
    username: string;              // Unique alphanumeric (3-30 chars)
    email: string;                 // Unique lowercased email
    password_hash: string;         // Argon2id or bcrypt hash
    role_id: Types.ObjectId;       // Reference to roles_permissions
    status: 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING_SETUP';
    profile: {
      first_name: string;
      last_name: string;
      title?: string;
      department?: string;
    };
    security: {
      failed_login_attempts: number;
      lockout_until?: Date;
      password_changed_at: Date;
      refresh_token_family?: string; // SHA-256 hash for rotation
    };
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:**
  - `username`: Required, Regex `/^[a-zA-Z0-9_-]{3,30}$/`, unique index.
  - `email`: Required, valid RFC 5322 email regex, unique index.
  - `password_hash`: Required string, never returned in API queries (`select: false`).
- **References:** `role_id` references `roles_permissions._id`.
- **Indexing Strategy:**
  - `{"username": 1}`: Unique.
  - `{"email": 1}`: Unique.
  - `{"status": 1, "role_id": 1}`: Compound index for administrative user listings.
- **Retention:** Permanent. Soft deletion via `status: 'SUSPENDED'` preserves audit and case history integrity.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567801",
    "username": "sec_analyst_1",
    "email": "analyst1@sentinelx.local",
    "password_hash": "$argon2id$v=19$m=65536,t=3,p=4$...",
    "role_id": "672b14d8e4b09c1234567802",
    "status": "ACTIVE",
    "profile": {
      "first_name": "Sarah",
      "last_name": "Connor",
      "title": "Tier 1 SOC Analyst",
      "department": "Cyber Defense Operations"
    },
    "security": {
      "failed_login_attempts": 0,
      "password_changed_at": "2026-11-06T12:00:00.000Z"
    },
    "created_at": "2026-11-06T12:00:00.000Z",
    "updated_at": "2026-11-06T12:00:00.000Z"
  }
  ```

---

### 2.2 Collection: `roles_permissions`
- **Purpose:** Defines granular operational capabilities and permission matrices for RBAC.
- **Fields & Types:**
  ```typescript
  interface IRolePermission {
    _id: Types.ObjectId;
    name: 'ADMIN' | 'SOC_MANAGER' | 'INCIDENT_RESPONDER' | 'SECURITY_ANALYST';
    display_name: string;
    description: string;
    is_system_role: boolean;       // Prevents deletion of core roles
    permissions: Array<{
      module: string;              // e.g., 'alerts', 'incidents', 'rules', 'agents'
      actions: Array<'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXECUTE'>;
    }>;
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:** `name` must be unique; `is_system_role` defaults to true for foundational roles.
- **Indexing Strategy:** `{"name": 1}`: Unique index.
- **Retention:** Permanent system collection.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567802",
    "name": "SECURITY_ANALYST",
    "display_name": "Security Analyst (Tier 1)",
    "description": "Alert triage, log exploration, and IOC investigation.",
    "is_system_role": true,
    "permissions": [
      { "module": "alerts", "actions": ["READ", "UPDATE"] },
      { "module": "events", "actions": ["READ"] },
      { "module": "iocs", "actions": ["READ"] },
      { "module": "dashboard", "actions": ["READ"] }
    ],
    "created_at": "2026-11-06T12:00:00.000Z"
  }
  ```

---

### 2.3 Collection: `endpoints`
- **Purpose:** Represents physical or virtual monitored host assets, inventory metadata, and environment assignments.
- **Fields & Types:**
  ```typescript
  interface IEndpoint {
    _id: Types.ObjectId;
    endpoint_id: string;          // Unique slug, e.g., 'ep_win11_dev01'
    hostname: string;
    os_family: 'windows' | 'linux' | 'darwin';
    os_details: {
      platform: string;           // e.g., 'Windows 11 Pro'
      release: string;            // e.g., '23H2'
      build: string;              // e.g., '22631.3880'
      arch: 'x64' | 'arm64';
    };
    network_interfaces: Array<{
      interface_name: string;
      mac_address: string;
      ipv4: string[];
      ipv6?: string[];
    }>;
    environment: 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
    criticality: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    active_agent_id?: Types.ObjectId;
    first_seen_at: Date;
    last_seen_at: Date;
    is_isolated: boolean;         // Placeholder for future containment
  }
  ```
- **Validation Rules:** `endpoint_id` unique string; `hostname` required.
- **References:** `active_agent_id` references `agents._id`.
- **Indexing Strategy:**
  - `{"endpoint_id": 1}`: Unique.
  - `{"hostname": 1}`: Non-unique (supports host queries).
  - `{"last_seen_at": -1, "criticality": 1}`: Compound index for asset lists.
- **Retention:** Permanent asset registry until explicitly decommissioned by an administrator.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567803",
    "endpoint_id": "ep_win11_laptop01",
    "hostname": "DESKTOP-SECENG1",
    "os_family": "windows",
    "os_details": {
      "platform": "Windows 11 Pro",
      "release": "23H2",
      "build": "22631.3880",
      "arch": "x64"
    },
    "network_interfaces": [
      {
        "interface_name": "Wi-Fi",
        "mac_address": "00:1A:2B:3C:4D:5E",
        "ipv4": ["192.168.1.150"]
      }
    ],
    "environment": "DEVELOPMENT",
    "criticality": "MEDIUM",
    "first_seen_at": "2026-11-06T12:00:00.000Z",
    "last_seen_at": "2026-11-06T12:30:00.000Z",
    "is_isolated": false
  }
  ```

---

### 2.4 Collection: `agents`
- **Purpose:** Tracks software agent installations, cryptographic credentials, heartbeat status, and telemetry health.
- **Fields & Types:**
  ```typescript
  interface IAgent {
    _id: Types.ObjectId;
    agent_id: string;             // Unique public ID, e.g., 'agt_9b1deb4d3b7d459'
    endpoint_id: Types.ObjectId;  // Reference to endpoints._id
    version: string;              // e.g., '1.0.0'
    status: 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'REVOKED';
    auth: {
      api_key_hash: string;       // SHA-256 hash of plaintext agent API key
      key_prefix: string;         // First 8 chars for audit lookup, e.g., 'agk_live_'
      enrolled_at: Date;
      enrolled_by?: Types.ObjectId;
    };
    health: {
      cpu_usage_pct: number;
      ram_usage_mb: number;
      spool_queue_depth: number;
      total_events_sent: number;
      total_batches_sent: number;
      last_batch_time?: Date;
    };
    last_heartbeat_at: Date;
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:**
  - `agent_id`: Unique string starting with `agt_`.
  - `auth.api_key_hash`: 64-character hex string.
  - `status`: Enum `['ONLINE', 'OFFLINE', 'DEGRADED', 'REVOKED']`.
- **References:** `endpoint_id` references `endpoints._id`.
- **Indexing Strategy:**
  - `{"agent_id": 1}`: Unique.
  - `{"auth.key_prefix": 1}`: Fast lookup during ingestion authorization.
  - `{"status": 1, "last_heartbeat_at": -1}`: Compound index for offline monitor worker.
- **Retention:** Permanent.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567804",
    "agent_id": "agt_9b1deb4d3b7d459",
    "endpoint_id": "672b14d8e4b09c1234567803",
    "version": "1.0.0",
    "status": "ONLINE",
    "auth": {
      "api_key_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "key_prefix": "agk_live_",
      "enrolled_at": "2026-11-06T12:00:00.000Z"
    },
    "health": {
      "cpu_usage_pct": 1.2,
      "ram_usage_mb": 42.5,
      "spool_queue_depth": 0,
      "total_events_sent": 14250,
      "total_batches_sent": 285
    },
    "last_heartbeat_at": "2026-11-06T12:30:00.000Z"
  }
  ```

---

### 2.5 Collection: `log_sources`
- **Purpose:** Defines telemetry channels and event filtering rules configured per agent.
- **Fields & Types:**
  ```typescript
  interface ILogSource {
    _id: Types.ObjectId;
    source_id: string;            // e.g., 'src_win_security'
    agent_id: Types.ObjectId;     // Reference to agents._id
    provider: string;             // e.g., 'Microsoft-Windows-Security-Auditing'
    channel: string;              // e.g., 'Security', 'System', 'auth.log'
    os_type: 'windows' | 'linux';
    is_enabled: boolean;
    filter_rules: {
      included_event_ids: number[]; // e.g., [4624, 4625, 4688, 4672, 7045]
      excluded_event_ids: number[];
      max_batch_size: number;     // Default 50
      flush_interval_sec: number; // Default 5
    };
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:** `source_id` unique string; `agent_id` valid reference.
- **Indexing Strategy:**
  - `{"agent_id": 1, "channel": 1}`: Unique compound index.
  - `{"is_enabled": 1}`: Filter for active sources.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567805",
    "source_id": "src_win_sec_auditing",
    "agent_id": "672b14d8e4b09c1234567804",
    "provider": "Microsoft-Windows-Security-Auditing",
    "channel": "Security",
    "os_type": "windows",
    "is_enabled": true,
    "filter_rules": {
      "included_event_ids": [4624, 4625, 4688, 4672, 7045],
      "excluded_event_ids": [],
      "max_batch_size": 50,
      "flush_interval_sec": 5
    }
  }
  ```

---

### 2.6 Collection: `security_events`
- **Purpose:** Stores normalized endpoint telemetry adhering to the SentinelX Common Event Schema.
- **Fields & Types:** Comprehensive schema defined in Section 5 and [`docs/database/EVENT_SCHEMA.md`](file:///e:/Projects/SentinelX/docs/database/EVENT_SCHEMA.md).
- **Indexing Strategy:**
  - `{"@timestamp": -1}`: Chronological queries.
  - `{"@timestamp": -1, "event.code": 1}`: Filter by Event ID over time.
  - `{"@timestamp": -1, "host.hostname": 1}`: Per-host activity.
  - `{"@timestamp": -1, "user.name": 1}`: User behavior tracking.
  - `{"agent_id": 1, "source_record_id": 1, "@timestamp": 1}`: Unique compound index for duplicate prevention.
  - `{"ingested_at": 1}`: **TTL Index** with `expireAfterSeconds: 1209600` (14 days configurable proposed default).
- **Retention:** Automatically expired by TTL index, unless referenced in an active incident case.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567806",
    "event_uuid": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "schema_version": "1.0.0",
    "@timestamp": "2026-11-06T12:28:45.120Z",
    "ingested_at": "2026-11-06T12:28:46.010Z",
    "agent_id": "672b14d8e4b09c1234567804",
    "endpoint_id": "672b14d8e4b09c1234567803",
    "source_record_id": 849201,
    "event": {
      "code": 4625,
      "action": "logon-failed",
      "category": "authentication",
      "severity": "MEDIUM",
      "provider": "Microsoft-Windows-Security-Auditing",
      "channel": "Security"
    },
    "host": {
      "hostname": "DESKTOP-SECENG1",
      "ip": "192.168.1.150",
      "os": "windows"
    },
    "user": {
      "name": "Administrator",
      "domain": "WORKGROUP",
      "logon_type": 2
    },
    "process": {
      "name": "runas.exe",
      "path": "C:\\Windows\\System32\\runas.exe"
    },
    "network": {
      "source_ip": "127.0.0.1",
      "source_port": 50432
    },
    "raw": { ... }
  }
  ```

---

### 2.7 Collection: `detection_rules`
- **Purpose:** Stores declarative detection rules, correlation parameters, and MITRE ATT&CK taxonomy tags.
- **Fields & Types:**
  ```typescript
  interface IDetectionRule {
    _id: Types.ObjectId;
    rule_id: string;              // e.g., 'WIN-AUTH-001'
    name: string;
    description: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
    status: 'ENABLED' | 'DISABLED' | 'TESTING';
    rule_type: 'SINGLE_EVENT' | 'THRESHOLD_WINDOW';
    detection_logic: {
      query_conditions: Record<string, any>; // MongoDB-compatible filter
      window_seconds?: number;               // For threshold rules
      threshold_count?: number;
      group_by_fields?: string[];            // e.g., ['user.name', 'host.hostname']
    };
    mitre_techniques: Array<{
      tactic: string;                        // e.g., 'Credential Access'
      technique_id: string;                  // e.g., 'T1110'
      technique_name: string;                // e.g., 'Brute Force'
    }>;
    suppression_window_sec: number;          // Default 300s to prevent alert storming
    author: string;
    version: number;
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:** `rule_id` unique slug; `severity` valid enum; `detection_logic.query_conditions` validated before saving.
- **Indexing Strategy:**
  - `{"rule_id": 1}`: Unique.
  - `{"status": 1, "severity": 1}`: Compound index for detection engine rule synchronization.
- **Retention:** Permanent.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567807",
    "rule_id": "WIN-BRUTE-FORCE-001",
    "name": "Multiple Failed Windows Logons Detected",
    "description": "Detects 5 or more failed logon attempts (Event ID 4625) within 60 seconds.",
    "severity": "HIGH",
    "status": "ENABLED",
    "rule_type": "THRESHOLD_WINDOW",
    "detection_logic": {
      "query_conditions": { "event.code": 4625 },
      "window_seconds": 60,
      "threshold_count": 5,
      "group_by_fields": ["user.name", "host.hostname"]
    },
    "mitre_techniques": [
      { "tactic": "Credential Access", "technique_id": "T1110", "technique_name": "Brute Force" }
    ],
    "suppression_window_sec": 300,
    "author": "SentinelX Security Engineering",
    "version": 1,
    "created_at": "2026-11-06T12:00:00.000Z"
  }
  ```

---

### 2.8 Collection: `alerts`
- **Purpose:** Stores synthesized threat alerts generated upon detection rule matches or IOC correlations.
- **Fields & Types:**
  ```typescript
  interface IAlert {
    _id: Types.ObjectId;
    alert_id: string;             // Unique slug, e.g., 'alt_178492048201'
    rule_id: Types.ObjectId;      // Reference to detection_rules._id
    title: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
    status: 'NEW' | 'ACKNOWLEDGED' | 'UNDER_INVESTIGATION' | 'CONFIRMED_TRUE_POSITIVE' | 'CLOSED_FALSE_POSITIVE' | 'ESCALATED';
    agent_id: Types.ObjectId;     // Reference to agents._id
    endpoint_id: Types.ObjectId;  // Reference to endpoints._id
    trigger_event_ids: Types.ObjectId[]; // Array of references to security_events._id
    trigger_summary: {
      user_name?: string;
      hostname: string;
      source_ip?: string;
      process_name?: string;
      details: string;
    };
    mitre_mappings: Array<{
      tactic: string;
      technique_id: string;
    }>;
    assigned_to?: Types.ObjectId; // Reference to users._id
    incident_id?: Types.ObjectId; // Reference to incidents._id if escalated
    triage_history: Array<{
      author_id: Types.ObjectId;
      action: string;
      notes?: string;
      timestamp: Date;
    }>;
    suppression_fingerprint: string; // Hash of rule_id + target entity
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:** `alert_id` unique; `status` valid enum; transitioning to `CLOSED_FALSE_POSITIVE` mandates an explanatory note.
- **Indexing Strategy:**
  - `{"alert_id": 1}`: Unique.
  - `{"created_at": -1, "status": 1}`: Compound index for triage queue listing.
  - `{"severity": 1, "status": 1}`: Dashboard severity rollups.
  - `{"suppression_fingerprint": 1, "created_at": -1}`: Suppression window lookup.
- **Retention:** Permanent.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567808",
    "alert_id": "alt_84b1f92a10",
    "rule_id": "672b14d8e4b09c1234567807",
    "title": "Multiple Failed Windows Logons Detected",
    "severity": "HIGH",
    "status": "NEW",
    "agent_id": "672b14d8e4b09c1234567804",
    "endpoint_id": "672b14d8e4b09c1234567803",
    "trigger_event_ids": ["672b14d8e4b09c1234567806"],
    "trigger_summary": {
      "user_name": "Administrator",
      "hostname": "DESKTOP-SECENG1",
      "source_ip": "127.0.0.1",
      "details": "Threshold exceeded: 5 failed logons within 60 seconds."
    },
    "mitre_mappings": [
      { "tactic": "Credential Access", "technique_id": "T1110" }
    ],
    "suppression_fingerprint": "a9f8b4c0d1e2",
    "created_at": "2026-11-06T12:29:00.000Z"
  }
  ```

---

### 2.9 Collection: `incidents`
- **Purpose:** Represents multi-alert security investigations, case management metadata, SLA tracking, and remediation workflows.
- **Fields & Types:**
  ```typescript
  interface IIncident {
    _id: Types.ObjectId;
    incident_id: string;          // Human-readable, e.g., 'INC-2026-0001'
    title: string;
    summary: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    status: 'OPEN' | 'INVESTIGATING' | 'CONTAINMENT' | 'ERADICATION' | 'RECOVERY' | 'CLOSED_RESOLVED' | 'CLOSED_UNRESOLVED';
    lead_responder_id: Types.ObjectId; // Reference to users._id
    contributor_ids: Types.ObjectId[];
    linked_alert_ids: Types.ObjectId[]; // Array of alerts._id
    affected_endpoints: Types.ObjectId[]; // Array of endpoints._id
    affected_users: string[];
    evidence_items: Array<{
      evidence_type: 'EVENT' | 'HASH' | 'IP' | 'DOMAIN' | 'FILE' | 'NOTE';
      value: string;
      description: string;
      added_by: Types.ObjectId;
      added_at: Date;
    }>;
    containment: {
      actions_taken: string[];
      is_contained: boolean;
      contained_at?: Date;
    };
    root_cause?: string;
    lessons_learned?: string;
    sla: {
      target_containment_at: Date;
      resolved_at?: Date;
    };
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:** `incident_id` unique string; `severity` and `status` valid enums.
- **Indexing Strategy:**
  - `{"incident_id": 1}`: Unique.
  - `{"status": 1, "severity": 1, "created_at": -1}`: Compound index for case lists.
  - `{"lead_responder_id": 1}`: Filter cases by assigned lead.
- **Retention:** Permanent archive.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567809",
    "incident_id": "INC-2026-0001",
    "title": "Brute Force Attack Escalation on DESKTOP-SECENG1",
    "summary": "Targeted credential brute force on local Administrator account followed by encoded PowerShell execution.",
    "severity": "HIGH",
    "status": "OPEN",
    "lead_responder_id": "672b14d8e4b09c1234567801",
    "contributor_ids": ["672b14d8e4b09c1234567801"],
    "linked_alert_ids": ["672b14d8e4b09c1234567808"],
    "affected_endpoints": ["672b14d8e4b09c1234567803"],
    "affected_users": ["Administrator"],
    "evidence_items": [
      {
        "evidence_type": "IP",
        "value": "127.0.0.1",
        "description": "Loopback attacker source",
        "added_by": "672b14d8e4b09c1234567801",
        "added_at": "2026-11-06T12:35:00.000Z"
      }
    ],
    "containment": {
      "actions_taken": ["Account locked manually"],
      "is_contained": true,
      "contained_at": "2026-11-06T12:40:00.000Z"
    },
    "sla": {
      "target_containment_at": "2026-11-06T13:30:00.000Z"
    },
    "created_at": "2026-11-06T12:30:00.000Z"
  }
  ```

---

### 2.10 Collection: `incident_timelines`
- **Purpose:** Stores chronological milestones, analyst observations, forensic discoveries, and remediation actions linked to an incident.
- **Fields & Types:**
  ```typescript
  interface IIncidentTimeline {
    _id: Types.ObjectId;
    incident_id: Types.ObjectId;  // Reference to incidents._id
    entry_type: 'ALERT' | 'OBSERVATION' | 'EVIDENCE' | 'ACTION' | 'STATUS_CHANGE';
    title: string;
    description: string;
    occurred_at: Date;            // Historical timestamp of the activity
    recorded_at: Date;            // Time the entry was written to DB
    actor_id?: Types.ObjectId;    // Reference to users._id (null for automated alerts)
    metadata?: Record<string, any>;
  }
  ```
- **Validation Rules:** `incident_id` required; `occurred_at` required Date.
- **Indexing Strategy:**
  - `{"incident_id": 1, "occurred_at": 1}`: Compound index for chronological timeline rendering.
- **Retention:** Permanent.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567810",
    "incident_id": "672b14d8e4b09c1234567809",
    "entry_type": "ALERT",
    "title": "Alert Linked: Multiple Failed Windows Logons Detected",
    "description": "5 consecutive failed interactive logons recorded within 60 seconds.",
    "occurred_at": "2026-11-06T12:28:45.000Z",
    "recorded_at": "2026-11-06T12:30:00.000Z"
  }
  ```

---

### 2.11 Collection: `iocs` (Indicators of Compromise)
- **Purpose:** Centralized threat indicator database supporting real-time $O(1)$ memory matching and retrospective historical queries.
- **Fields & Types:**
  ```typescript
  interface IIOC {
    _id: Types.ObjectId;
    value: string;                // Normalized value (e.g., lowercased IP, domain, hash)
    type: 'IPV4' | 'IPV6' | 'DOMAIN' | 'URL' | 'MD5' | 'SHA1' | 'SHA256';
    threat_type: 'C2' | 'MALWARE' | 'PHISHING' | 'RANSOMWARE' | 'SUSPICIOUS';
    confidence: number;           // 0 to 100
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    description: string;
    source_id?: Types.ObjectId;   // Reference to threat_intel_sources._id
    tags: string[];
    is_active: boolean;
    expires_at?: Date;
    created_at: Date;
    updated_at: Date;
  }
  ```
- **Validation Rules:**
  - `value`: Required string, strict regex validation matching `type` (e.g., RFC IPv4/IPv6, FQDN domain, 64-char hex for SHA256).
  - `confidence`: Integer between 0 and 100.
- **Indexing Strategy:**
  - `{"value": 1, "is_active": 1}`: Compound unique index for sub-millisecond lookup and duplicate prevention.
  - `{"type": 1, "is_active": 1}`: Bulk sync to Python detection engine.
- **Retention:** Permanent until deactivated or expired.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567811",
    "value": "198.51.100.25",
    "type": "IPV4",
    "threat_type": "C2",
    "confidence": 90,
    "severity": "HIGH",
    "description": "Known Cobalt Strike C2 IP observed in adversary infrastructure.",
    "tags": ["cobalt-strike", "c2", "external"],
    "is_active": true,
    "created_at": "2026-11-06T12:00:00.000Z"
  }
  ```

---

### 2.12 Collection: `threat_intel_sources`
- **Purpose:** Catalogs external threat feeds, advisory sources, and internal intelligence origins.
- **Fields & Types:**
  ```typescript
  interface IThreatIntelSource {
    _id: Types.ObjectId;
    name: string;                 // e.g., 'Internal CTI Team', 'AlienVault OTX'
    source_type: 'INTERNAL' | 'COMMERCIAL_FEED' | 'OPEN_SOURCE' | 'COMMUNITY';
    url?: string;
    is_active: boolean;
    reliability_rating: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'; // Admiralty scale
    total_indicators_count: number;
    last_sync_at?: Date;
    created_at: Date;
  }
  ```
- **Indexing Strategy:** `{"name": 1}`: Unique index.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567812",
    "name": "Internal CTI Research",
    "source_type": "INTERNAL",
    "is_active": true,
    "reliability_rating": "A",
    "total_indicators_count": 45,
    "created_at": "2026-11-06T12:00:00.000Z"
  }
  ```

---

### 2.13 Collection: `mitre_techniques`
- **Purpose:** Reference taxonomy mapping MITRE ATT&CK Enterprise tactics and techniques.
- **Fields & Types:**
  ```typescript
  interface IMitreTechnique {
    _id: Types.ObjectId;
    technique_id: string;         // e.g., 'T1059.001'
    name: string;                 // e.g., 'PowerShell'
    tactics: string[];            // e.g., ['Execution']
    description: string;
    detection_rule_count: number; // Aggregate count of enabled rules covering technique
    url: string;
  }
  ```
- **Indexing Strategy:** `{"technique_id": 1}`: Unique index; `{"tactics": 1}`: Matrix navigation.
- **Retention:** Permanent reference data initialized during seeding.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567813",
    "technique_id": "T1059.001",
    "name": "PowerShell",
    "tactics": ["Execution"],
    "description": "Adversaries may abuse PowerShell commands and scripts for execution.",
    "detection_rule_count": 2,
    "url": "https://attack.mitre.org/techniques/T1059/001/"
  }
  ```

---

### 2.14 Collection: `audit_logs`
- **Purpose:** Immutable compliance audit trail recording all administrative, operational, and authentication events.
- **Fields & Types:**
  ```typescript
  interface IAuditLog {
    _id: Types.ObjectId;
    timestamp: Date;
    actor: {
      user_id?: Types.ObjectId;  // null for system/agent actions
      username: string;
      role?: string;
      ip_address: string;
      user_agent?: string;
    };
    action: string;                // e.g., 'USER_LOGIN', 'RULE_UPDATE', 'ALERT_STATUS_CHANGE', 'INCIDENT_CLOSE'
    target_resource: {
      collection_name: string;
      resource_id: string;
    };
    status: 'SUCCESS' | 'FAILURE';
    change_delta?: {
      before?: Record<string, any>;
      after?: Record<string, any>;
    };
  }
  ```
- **Indexing Strategy:**
  - `{"timestamp": -1, "action": 1}`: Chronological compliance review.
  - `{"actor.username": 1, "timestamp": -1}`: User activity audits.
  - `{"target_resource.resource_id": 1}`: Resource history tracking.
- **Retention:** Permanent compliance record (minimum 365 days).
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567814",
    "timestamp": "2026-11-06T12:40:00.000Z",
    "actor": {
      "user_id": "672b14d8e4b09c1234567801",
      "username": "sec_analyst_1",
      "role": "SECURITY_ANALYST",
      "ip_address": "127.0.0.1"
    },
    "action": "ALERT_STATUS_CHANGE",
    "target_resource": {
      "collection_name": "alerts",
      "resource_id": "alt_84b1f92a10"
    },
    "status": "SUCCESS",
    "change_delta": {
      "before": { "status": "NEW" },
      "after": { "status": "ESCALATED" }
    }
  }
  ```

---

### 2.15 Collection: `system_settings`
- **Purpose:** Dynamic platform-level configuration parameters, retention policies, and thresholds.
- **Fields & Types:**
  ```typescript
  interface ISystemSetting {
    _id: Types.ObjectId;
    key: string;                  // e.g., 'retention_days', 'agent_heartbeat_timeout_sec'
    value: any;                   // Dynamic typed value (number, string, boolean)
    category: 'RETENTION' | 'AGENT' | 'INGESTION' | 'DETECTION' | 'NOTIFICATION';
    description: string;
    updated_by: Types.ObjectId;   // Reference to users._id
    updated_at: Date;
  }
  ```
- **Indexing Strategy:** `{"key": 1}`: Unique index.
- **Retention:** Permanent.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567815",
    "key": "retention_days",
    "value": 14,
    "category": "RETENTION",
    "description": "Proposed configurable default retention window for raw security events.",
    "updated_at": "2026-11-06T12:00:00.000Z"
  }
  ```

---

### 2.16 Collection: `reports`
- **Purpose:** Stores generated executive summaries, post-incident reviews (PIR), and analytical compliance documents.
- **Fields & Types:**
  ```typescript
  interface IReport {
    _id: Types.ObjectId;
    report_id: string;            // e.g., 'REP-2026-001'
    title: string;
    report_type: 'INCIDENT_PIR' | 'WEEKLY_SOC_SUMMARY' | 'DETECTION_COVERAGE';
    incident_id?: Types.ObjectId; // Reference to incidents._id if applicable
    generated_by: Types.ObjectId; // Reference to users._id
    format: 'MARKDOWN' | 'HTML' | 'JSON';
    content: string;              // Structured markdown or JSON report content
    metadata: {
      generated_at: Date;
      covered_time_window: {
        from: Date;
        to: Date;
      };
    };
  }
  ```
- **Indexing Strategy:**
  - `{"report_id": 1}`: Unique.
  - `{"report_type": 1, "metadata.generated_at": -1}`: Report catalog view.
- **Retention:** Permanent report archive.
- **Example Document:**
  ```json
  {
    "_id": "672b14d8e4b09c1234567816",
    "report_id": "REP-2026-0001",
    "title": "Post-Incident Review: INC-2026-0001",
    "report_type": "INCIDENT_PIR",
    "incident_id": "672b14d8e4b09c1234567809",
    "generated_by": "672b14d8e4b09c1234567801",
    "format": "MARKDOWN",
    "content": "# Post-Incident Review: INC-2026-0001\n\n## Executive Summary\n...",
    "metadata": {
      "generated_at": "2026-11-06T13:00:00.000Z",
      "covered_time_window": {
        "from": "2026-11-06T12:00:00.000Z",
        "to": "2026-11-06T13:00:00.000Z"
      }
    }
  }
  ```
