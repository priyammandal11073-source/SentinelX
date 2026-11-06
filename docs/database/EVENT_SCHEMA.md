# SentinelX — Common Event Schema (CES) Specification

## 1. Schema Philosophy & Alignment

The **SentinelX Common Event Schema (CES)** establishes a unified, structured data format for normalizing polymorphic security telemetry originating from Windows and Linux operating systems. 

The schema is governed by four core design tenets:
1. **ECS/OCSF Alignment:** Modeled upon industry-standard taxonomies (Elastic Common Schema and Open Cybersecurity Schema Framework), ensuring familiar field nomenclature for detection engineering and analyst query authoring.
2. **Multi-Source Support:** A single common envelope guarantees uniform querying across operating systems, while dedicated `source_data` namespaces hold vendor-specific telemetry without polluting root fields.
3. **Forensic Integrity:** Unmodified raw log payloads are preserved alongside normalized fields, ensuring evidentiary defensibility for incident response and legal proceedings.
4. **Data Minimization:** High-risk credentials, plaintext password strings, and sensitive memory blocks are sanitized or excluded prior to database persistence.

---

## 2. Common Event Schema (Version 1.0.0) Specification

```typescript
interface ISentinelXEvent {
  // --- Core Identification & Versioning ---
  _id: Types.ObjectId;
  event_uuid: string;             // Globally unique UUIDv4
  schema_version: '1.0.0';        // SemVer schema version
  agent_id: Types.ObjectId;       // Reference to agents._id
  endpoint_id: Types.ObjectId;    // Reference to endpoints._id
  source_record_id: number;       // Native OS Event Record Number / Sequence ID

  // --- Temporal Attributes (UTC) ---
  "@timestamp": Date;             // Exact OS occurrence time (ISO-8601 UTC)
  ingested_at: Date;              // Gateway receive timestamp (ISO-8601 UTC)

  // --- Classification & Taxonomy ---
  event: {
    code: number;                 // Numeric Event ID (e.g., 4624, 4688) or Linux Syscall ID
    action: string;               // Normalized action slug (e.g., 'logon-failed', 'process-created')
    category: 'authentication' | 'process' | 'network' | 'privilege' | 'system' | 'file';
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
    provider: string;             // e.g., 'Microsoft-Windows-Security-Auditing' or 'auditd'
    channel: string;              // e.g., 'Security', 'System', '/var/log/audit/audit.log'
  };

  // --- Host Environment ---
  host: {
    hostname: string;             // FQDN or NetBIOS host name
    ip: string;                   // Primary host IP address
    os: 'windows' | 'linux';      // Operating system family
    os_version?: string;          // e.g., '10.0.22631'
  };

  // --- User Identity ---
  user?: {
    name?: string;                // Normalized target username (e.g., 'Administrator', 'root')
    domain?: string;              // Domain or NetBIOS realm (e.g., 'WORKGROUP', 'CORP')
    id?: string;                  // Security Identifier (SID) on Windows or UID on Linux
    logon_type?: number;          // Windows Logon Type (e.g., 2 Interactive, 3 Network, 10 RDP)
  };

  // --- Process & Execution Context ---
  process?: {
    name?: string;                // Process executable name (e.g., 'powershell.exe', 'sudo')
    path?: string;                // Absolute executable path
    command_line?: string;        // Full executed command line with arguments
    pid?: number;                 // Process Identifier
    parent_name?: string;         // Parent executable name (e.g., 'winword.exe', 'bash')
    parent_pid?: number;          // Parent Process Identifier
    hash_sha256?: string;         // SHA-256 process hash if available
  };

  // --- Network Telemetry ---
  network?: {
    source_ip?: string;           // Remote or connecting IP
    source_port?: number;
    destination_ip?: string;      // Target IP
    destination_port?: number;
    protocol?: string;            // 'tcp', 'udp', 'icmp'
  };

  // --- Human-Readable Summary ---
  message: string;                // Concise descriptive event summary

  // --- Operating System Specific Extensions ---
  source_data: {
    windows?: {
      Status?: string;            // NTSTATUS failure code (e.g., '0xC000006D')
      SubStatus?: string;         // Substatus failure code (e.g., '0xC000006A')
      WorkstationName?: string;
      LogonGuid?: string;
      PrivilegeList?: string[];
      ServiceFileName?: string;
    };
    linux?: {
      syscall_name?: string;      // e.g., 'execve', 'connect'
      auid?: number;              // Audit UID
      euid?: number;              // Effective UID
      tty?: string;               // Terminal device
      comm?: string;              // Command name
      cwd?: string;               // Current working directory
    };
  };

  // --- Forensics & Metadata ---
  raw: Record<string, any>;       // Unmodified raw event dictionary/XML from agent
  metadata: {
    batch_id: string;             // Batch UUID for ingestion tracing
    agent_version: string;
    normalized_by: string;        // Ingestion service version
  };
}
```

---

## 3. Data Integrity, Deduplication & Normalization Rules

### 3.1 Unique Event Identification & Deduplication
To guarantee that network retries or replayed agent batches never insert duplicate records:
1. Every event has a unique `event_uuid` assigned by the agent upon collection.
2. MongoDB enforces a **Compound Unique Index**:
   ```javascript
   db.security_events.createIndex(
     { "agent_id": 1, "source_record_id": 1, "@timestamp": 1 },
     { unique: true }
   );
   ```
3. If an agent retransmits a spooled batch following a dropped HTTP 202 acknowledgment, MongoDB silently ignores duplicate records via `insertMany({ ordered: false })` while successfully persisting newly arrived records.

### 3.2 Timestamp Handling and UTC Normalization
- All timestamps (`@timestamp`, `ingested_at`) must be normalized to **UTC ISO-8601 strings** with millisecond precision before persistence.
- Windows local timestamps with timezone offsets are parsed using standard UTC epoch conversions.
- The field `@timestamp` strictly reflects the operating system occurrence time. The field `ingested_at` reflects the exact server reception time.

### 3.3 Handling Missing, Null, or Malformed Fields
- If an expected field is absent in the source OS log (e.g., an event has no network connection), the corresponding field is set to `null` or omitted rather than populated with placeholder strings like `"N/A"` or `""`.
- If a critical field fails type validation (e.g., non-numeric port or invalid IP syntax), the event is stored with a `schema_error` flag in `metadata`, ensuring telemetry is never discarded while alerting detection engineers to parser discrepancies.

### 3.4 Data Privacy & Sensitive Information Sanitization
- Command-line arguments are scanned during normalization. Known password-passing parameters (e.g., `-p `, `--password `, `net user /add`) are redacted to `[REDACTED_BY_NORMALIZER]` prior to persistence.
- Raw memory hex dumps and non-text binary buffers are excluded from collection.

---

## 4. Concrete Example Payloads

### 4.1 Example: Windows Failed Interactive Logon (Event ID 4625)
```json
{
  "_id": "672b14d8e4b09c1234567806",
  "event_uuid": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "schema_version": "1.0.0",
  "agent_id": "672b14d8e4b09c1234567804",
  "endpoint_id": "672b14d8e4b09c1234567803",
  "source_record_id": 849201,
  "@timestamp": "2026-11-06T12:28:45.120Z",
  "ingested_at": "2026-11-06T12:28:46.010Z",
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
    "os": "windows",
    "os_version": "10.0.22631"
  },
  "user": {
    "name": "Administrator",
    "domain": "WORKGROUP",
    "logon_type": 2
  },
  "process": {
    "name": "runas.exe",
    "path": "C:\\Windows\\System32\\runas.exe",
    "pid": 5284
  },
  "network": {
    "source_ip": "127.0.0.1",
    "source_port": 50432
  },
  "message": "An account failed to log on: User 'Administrator' via 'runas.exe' (Logon Type 2).",
  "source_data": {
    "windows": {
      "Status": "0xC000006D",
      "SubStatus": "0xC000006A",
      "WorkstationName": "DESKTOP-SECENG1"
    }
  },
  "raw": {
    "TargetUserName": "Administrator",
    "TargetDomainName": "WORKGROUP",
    "Status": "0xC000006D",
    "SubStatus": "0xC000006A",
    "LogonType": 2,
    "WorkstationName": "DESKTOP-SECENG1",
    "IpAddress": "127.0.0.1",
    "IpPort": "50432",
    "ProcessName": "C:\\Windows\\System32\\runas.exe",
    "ProcessId": "0x14a4"
  },
  "metadata": {
    "batch_id": "bch_91f83a20-b4d1-4198",
    "agent_version": "1.0.0",
    "normalized_by": "sentinelx-ingestion-v1"
  }
}
```

### 4.2 Example: Future Linux Sudo Command Execution (Syscall / Audit)
```json
{
  "_id": "672b14d8e4b09c1234567820",
  "event_uuid": "c39a184b-9411-402a-9284-82a10b48c101",
  "schema_version": "1.0.0",
  "agent_id": "672b14d8e4b09c1234567830",
  "endpoint_id": "672b14d8e4b09c1234567831",
  "source_record_id": 194820,
  "@timestamp": "2026-11-06T12:35:10.450Z",
  "ingested_at": "2026-11-06T12:35:11.020Z",
  "event": {
    "code": 59,
    "action": "process-created",
    "category": "process",
    "severity": "HIGH",
    "provider": "auditd",
    "channel": "/var/log/audit/audit.log"
  },
  "host": {
    "hostname": "ubuntu-srv-01",
    "ip": "10.0.10.45",
    "os": "linux",
    "os_version": "Ubuntu 22.04 LTS"
  },
  "user": {
    "name": "developer",
    "id": "1001"
  },
  "process": {
    "name": "sudo",
    "path": "/usr/bin/sudo",
    "command_line": "sudo cat /etc/shadow",
    "pid": 14092,
    "parent_name": "bash",
    "parent_pid": 13810
  },
  "message": "User 'developer' executed privileged command: 'sudo cat /etc/shadow'.",
  "source_data": {
    "linux": {
      "syscall_name": "execve",
      "auid": 1001,
      "euid": 0,
      "tty": "pts0",
      "comm": "sudo",
      "cwd": "/home/developer"
    }
  },
  "raw": {
    "type": "EXECVE",
    "argc": "3",
    "a0": "sudo",
    "a1": "cat",
    "a2": "/etc/shadow"
  },
  "metadata": {
    "batch_id": "bch_02a49b10-72ce-4100",
    "agent_version": "1.0.0",
    "normalized_by": "sentinelx-ingestion-v1"
  }
}
```
