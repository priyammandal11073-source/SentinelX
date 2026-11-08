# SentinelX — Database Seeding Strategy & Specifications

## 1. Seeding Philosophy & Objectives

The database seeding mechanism initializes SentinelX with the necessary foundation to become operational immediately upon first launch. 

The seed process is governed by strict security and operational constraints:
1. **Zero Hardcoded Default Passwords:** The seeder will **never** create default administrative accounts with widely known credentials (e.g., `admin/admin` or `admin123`). Administrative credentials must be supplied via environment variables (`ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD`) or dynamically generated and printed securely once to the terminal.
2. **Absolute Idempotency:** The command `npm run db:seed` can be executed repeatedly on existing databases without creating duplicate records, resetting customized analyst passwords, or overwriting modified detection rules.
3. **Cryptographic Rigor:** Passwords must be hashed using **Argon2id** (memory cost: 64MB, time cost: 3 iterations, parallelism: 4) or **bcrypt** with a minimum work factor of 12 before being written to the database.

> **Documentation-Only Boundary:** This document establishes the technical specification, logic flow, and data fixtures for the seed runner. In accordance with project constraints, the implementation code (`scripts/seed.ts`) will be authored during Phase 1.

---

## 2. Seed Execution Flow & Command Interface

The seeding script will be invoked via npm:
```powershell
npm run db:seed
```

```mermaid
flowchart TD
    START(["Execute: npm run db:seed"]) --> ENV_CHECK{"Validate Environment Variables<br/>(MONGO_URI, ADMIN_PASSWORD)"}
    
    ENV_CHECK -- Missing Variables --> ERR_ENV["Abort with Helpful Error Message<br/>'Please provide ADMIN_INITIAL_PASSWORD in .env'"]
    ENV_CHECK -- Valid --> CONNECT["Establish Mongoose Connection"]
    
    CONNECT --> SEED_ROLES["1. Seed Roles & Permissions<br/>(ADMIN, SOC_MANAGER, IR, ANALYST)<br/>Using Upsert by Role Name"]
    SEED_ROLES --> SEED_ADMIN["2. Seed Administrator Account<br/>(Check existence of ADMIN role user)"]
    
    SEED_ADMIN --> ADMIN_EXISTS{"Admin User Exists?"}
    ADMIN_EXISTS -- Yes --> SKIP_ADMIN["Log: Admin account already exists. Skipping."]
    ADMIN_EXISTS -- No --> HASH_PASS["Hash ADMIN_INITIAL_PASSWORD via Argon2id"] --> INSERT_ADMIN["Insert Admin into 'users'"]
    
    SKIP_ADMIN --> SEED_RULES["3. Seed Foundational Detection Rules<br/>(Upsert by rule_id)"]
    INSERT_ADMIN --> SEED_RULES
    
    SEED_RULES --> SEED_MITRE["4. Seed MITRE ATT&CK Taxonomy<br/>(Upsert by technique_id)"]
    SEED_MITRE --> SEED_SETTINGS["5. Seed Default System Settings<br/>(retention_days = 14, heartbeat = 30)"]
    
    SEED_SETTINGS --> AUDIT_RECORD["6. Write Audit Record<br/>'SYSTEM_DATABASE_SEEDED'"]
    AUDIT_RECORD --> SUCCESS(["Seeding Complete: Exit Code 0"])
```

---

## 3. Seeded Data Components

### 3.1 Roles and Permission Matrix
The seeder creates the four core platform roles in `roles_permissions` using an upsert strategy (`updateOne({ name }, { $setOnInsert: ... }, { upsert: true })`):
- `ADMIN`: Full administrative permissions across all collections.
- `SOC_MANAGER`: Read/write across alerts, incidents, rules, reports; read-only on system settings.
- `INCIDENT_RESPONDER`: Read/write on alerts, incidents, timelines, evidence, and IOCs.
- `SECURITY_ANALYST`: Read access on events, alerts, dashboard, IOCs; update access for alert triage.

### 3.2 Initial Administrator Account
- Sourced from:
  - `ADMIN_INITIAL_EMAIL` (default: `admin@sentinelx.local`)
  - `ADMIN_INITIAL_USERNAME` (default: `admin`)
  - `ADMIN_INITIAL_PASSWORD` (Mandatory in `.env`, minimum 12 characters containing uppercase, lowercase, numbers, and symbols).
- If an active user with role `ADMIN` already exists in MongoDB, the script logs an informational notice and **skips password modification**, preventing accidental administrative lockouts.

### 3.3 Foundational Detection Rules
The seeder loads five foundational rules into `detection_rules` using `rule_id` as the unique upsert key:

#### Rule 1: Windows Credential Brute Force
- `rule_id`: `WIN-BRUTE-FORCE-001`
- `name`: `Multiple Failed Windows Logons Detected (T1110)`
- `severity`: `HIGH`
- `rule_type`: `THRESHOLD_WINDOW`
- `detection_logic`:
  - `query_conditions`: `{ "event.code": 4625 }`
  - `window_seconds`: 60
  - `threshold_count`: 5
  - `group_by_fields`: `["user.name", "host.hostname"]`
- `mitre_techniques`: `[{ "tactic": "Credential Access", "technique_id": "T1110", "technique_name": "Brute Force" }]`
- `suppression_window_sec`: 300

#### Rule 2: Suspicious Encoded PowerShell Execution
- `rule_id`: `WIN-EXEC-POWERSHELL-ENC-002`
- `name`: `Suspicious Encoded PowerShell Command Execution (T1059.001)`
- `severity`: `HIGH`
- `rule_type`: `SINGLE_EVENT`
- `detection_logic`:
  - `query_conditions`:
    ```json
    {
      "event.code": 4688,
      "process.name": "powershell.exe",
      "process.command_line": { "$regex": "-(?i)(enc|encodedcommand)\\b" }
    }
    ```
- `mitre_techniques`: `[{ "tactic": "Execution", "technique_id": "T1059.001", "technique_name": "PowerShell" }]`
- `suppression_window_sec`: 180

#### Rule 3: Living-off-the-Land Binary (LOLBin) Abuse
- `rule_id`: `WIN-LOLBIN-CERTUTIL-003`
- `name`: `Suspicious CertUtil URL Download Activity (T1218)`
- `severity`: `CRITICAL`
- `rule_type`: `SINGLE_EVENT`
- `detection_logic`:
  - `query_conditions`:
    ```json
    {
      "event.code": 4688,
      "process.name": "certutil.exe",
      "process.command_line": { "$regex": "-(?i)(urlcache|split)\\b" }
    }
    ```
- `mitre_techniques`: `[{ "tactic": "Defense Evasion", "technique_id": "T1218", "technique_name": "System Binary Proxy Execution" }]`
- `suppression_window_sec`: 180

#### Rule 4: Suspicious Windows Service Installation
- `rule_id`: `WIN-PERSIST-SERVICE-004`
- `name`: `New Suspicious Windows Service Created (T1543.003)`
- `severity`: `MEDIUM`
- `rule_type`: `SINGLE_EVENT`
- `detection_logic`:
  - `query_conditions`: `{ "event.code": 7045 }`
- `mitre_techniques`: `[{ "tactic": "Persistence", "technique_id": "T1543.003", "technique_name": "Windows Service" }]`
- `suppression_window_sec`: 60

#### Rule 5: Linux Privilege Escalation via Sudoers
- `rule_id`: `LIN-PRIV-SUDO-005`
- `name`: `Unauthorized Sudo Command Execution Attempt (T1548.003)`
- `severity`: `HIGH`
- `rule_type`: `SINGLE_EVENT`
- `detection_logic`:
  - `query_conditions`:
    ```json
    {
      "event.provider": "auditd",
      "event.action": "sudo-failure"
    }
    ```
- `mitre_techniques`: `[{ "tactic": "Privilege Escalation", "technique_id": "T1548.003", "technique_name": "Sudo and Sudoers" }]`
- `suppression_window_sec`: 180

### 3.4 Default System Settings
The seeder initializes default operational parameters in `system_settings`:
- `retention_days`: `14` (Proposed configurable default for raw security events).
- `rate_limit_per_agent`: `100` (Batches per minute).
- `agent_heartbeat_timeout_sec`: `90` (Threshold before marking agent `OFFLINE`).

---

## 4. Failure Handling & Idempotency Verification

1. **Transactional Integrity:** Seeding operations execute inside a MongoDB transaction (replica set / single-node replica set) or execute with deterministic upsert semantics.
2. **Safe Re-runs:**
   ```powershell
   # Running seed once
   npm run db:seed
   # Output: Roles seeded. Admin created. Rules seeded (5).

   # Running seed again
   npm run db:seed
   # Output: Roles up to date. Admin already exists (skipped). Rules up to date (5).
   ```
3. **Connection Failure:** If MongoDB is unreachable on `127.0.0.1:27017`, the script outputs a clear error message: `"Failed to connect to MongoDB. Is 'docker compose -f docker-compose.db.yml up -d' running?"` and terminates with exit code 1.
