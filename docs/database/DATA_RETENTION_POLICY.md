# SentinelX — Data Retention & Storage Policy Specification

## 1. Retention Philosophy & Governance

Security telemetry systems generate substantial data volumes that, if unchecked, degrade query latency, exhaust disk space, and increase infrastructure costs. Conversely, investigative and compliance workflows demand that critical forensic evidence, alert histories, and audit trails remain preserved indefinitely.

SentinelX enforces a **two-tier data retention governance model**:
1. **Ephemeral Telemetry Tier (Configurable Proposed Default: 14 Days):** Raw endpoint security events are held in high-speed indexed storage to support immediate threat hunting and detection. Because event retention is an operational parameter governed by organizational policy and storage capacity, the **14-day retention window is explicitly designated as a configurable proposed default**, adjustable via platform settings.
2. **Permanent Evidentiary Tier:** Security alerts, incident cases, forensic evidence items, investigation timelines, and administrative audit trails are **never automatically purged**. When an alert is escalated into an incident, triggering events are duplicated into the case evidence locker, preserving their evidentiary integrity permanently regardless of raw event expiration.

---

## 2. Retention Schedule by Collection

| Collection | Proposed Default Retention | Purge Mechanism | Evidentiary Preservation Policy |
|---|:---:|---|---|
| `security_events` | **14 Days (Configurable Default)** | Native MongoDB TTL Index | Events linked to incidents are copied to `incidents.evidence_items`. |
| `alerts` | **Permanent (Indefinite)** | None | Historical alert record preserved for SLA and trend analytics. |
| `incidents` | **Permanent (Indefinite)** | None | Official case record preserved for compliance and legal review. |
| `incident_timelines` | **Permanent (Indefinite)** | None | Chronological reconstruction preserved with incident case. |
| `audit_logs` | **365 Days / Permanent** | Administrative Archival | Immutable audit trail required for compliance and accountability. |
| `iocs` | **Until Expiration Date** | Scheduled Worker | Indicators expire when `expires_at < NOW()`, moving to inactive state. |
| `agents` & `endpoints` | **Permanent** | Soft Deletion (`REVOKED`) | Asset inventory preserved for historical forensics. |
| `detection_rules` | **Permanent** | Versioning (`version`) | Deprecated rules are set to `DISABLED`, never deleted. |
| `reports` | **Permanent** | None | Exported Post-Incident Review documents archived indefinitely. |

---

## 3. MongoDB TTL Index Implementation Mechanics

### 3.1 Native TTL Index Configuration
To automate the expiration of unlinked raw security telemetry without consuming application CPU cycles, MongoDB's native Time-To-Live (TTL) index thread runs against the `security_events` collection:

```javascript
// Creates a TTL index on ingested_at expiring after 1,209,600 seconds (14 days proposed default)
db.security_events.createIndex(
  { "ingested_at": 1 },
  { 
    expireAfterSeconds: 1209600,
    name: "ttl_security_events_retention"
  }
);
```

### 3.2 Dynamic Retention Window Adjustment
Because the 14-day window is a configurable operational parameter stored in `system_settings` (`key: 'retention_days'`), administrators can update the TTL window via API (`PATCH /api/v1/settings/retention_days`). The backend dynamically adjusts the MongoDB index definition using `collMod`:

```javascript
// Updates TTL index dynamically to a new value (e.g., 30 days = 2,592,000 seconds)
db.runCommand({
  collMod: "security_events",
  index: {
    keyPattern: { "ingested_at": 1 },
    expireAfterSeconds: newRetentionSeconds
  }
});
```

---

## 4. Volume Estimations & Capacity Planning

> **Empirical Validation Note:** The storage and memory projections below represent **proposed analytical models** for a local Windows 11 development host. Actual disk growth and RAM consumption are subject to empirical benchmarking under active WiredTiger cache configurations.

### 4.1 Telemetry Generation Profile (Single Windows 11 Host)
- **Average Event Generation Rate:** 300 to 1,000 events/hour during typical developer activity (interactive logons, background process executions, service updates).
- **Daily Ingestion Volume:** $\sim 15,000\text{ to }25,000\text{ events/day}$.
- **Average Normalized Document Size:** $\sim 1.2\text{ KB}$ (including parsed attributes, raw XML/Dict payload, and compound index overhead).
- **Daily Storage Footprint:** $20,000\text{ events/day} \times 1.2\text{ KB} \approx 24\text{ MB/day}$.

### 4.2 Retention Horizon Projections
| Retention Horizon | Estimated Event Count | Raw Data Size | Index Overhead (B-tree) | Total Disk Allocation |
|---|:---:|:---:|:---:|:---:|
| **7 Days** | ~140,000 events | ~168 MB | ~35 MB | ~203 MB |
| **14 Days (Default)** | ~280,000 events | ~336 MB | ~70 MB | ~406 MB |
| **30 Days** | ~600,000 events | ~720 MB | ~150 MB | ~870 MB |
| **90 Days** | ~1,800,000 events | ~2.16 GB | ~450 MB | ~2.61 GB |

### 4.3 RAM & WiredTiger Memory Footprint
- MongoDB's WiredTiger storage engine defaults to allocating $\max(256\text{ MB}, (\text{RAM} - 1\text{ GB}) \times 0.5)$ for internal caching.
- In our local Docker Compose deployment (`docker-compose.db.yml`), WiredTiger's cache is capped via the command-line flag `--wiredTigerCacheSizeGB 0.5` (512 MB). This provides predictable, bounded memory usage on a Windows 11 developer laptop while easily maintaining the entire active working set in memory.

---

## 5. Telemetry Archival Strategy (Cold Storage)

Before TTL deletion, organizations often require long-term compliance archival:
1. **Scheduled Archival Worker:** An optional CLI utility (`npm run db:archive --days=14`) exports events older than the retention threshold to compressed NDJSON (New-line Delimited JSON) files (`.json.gz`).
2. **Storage Location:** Archived files are stored in a dedicated local directory (`/var/sentinelx/archives/`) or offloaded to cold object storage (AWS S3 Glacier, Google Cloud Storage Coldline).
3. **Restoration Capability:** The SentinelX ingestion utility can rehydrate archived NDJSON files into a staging collection for retrospective cold-data forensic inquiries.
