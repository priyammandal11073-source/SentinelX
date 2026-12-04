# SentinelX Threat Intelligence & IOC Management (Stage 20)

## Overview

SentinelX Stage 20 introduces an offline-first **Advanced Threat Intelligence & IOC Management Engine**. The engine provides local indicator repository management, offline feed ingestion (CSV, JSON, STIX 2.1), bidirectional export, real-time correlation against telemetry (security events and alerts), and persistent match auditing.

---

## 1. Indicator Observable Types & Normalization

The engine supports 8 standard indicator observable types with strict validation and sanitization:

| Indicator Type | Canonical Format | Normalization Rules | Sanitization / Traversal Protection |
| :--- | :--- | :--- | :--- |
| `ipv4` | `x.x.x.x` (4 octets, 0–255) | Parsed into integers per octet, leading zeros stripped | Private RFC1918 (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16), loopback (127.0.0.0/8), and link-local (169.254.0.0/16) are excluded from malicious correlation. |
| `ipv6` | Lowercase hexadecimal | Strips bracket notation, lowercases | Loopback (`::1`), link-local (`fe80:`), and unique local (`fc00:`, `fd00:`) excluded. |
| `domain` | Lowercase FQDN | Strips `http(s)://`, path, query, port, and trailing dots | Validates regex `^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$` |
| `url` | Standard URI | Normalizes protocol scheme to lowercase | Retains case sensitivity for query string parameters and paths |
| `sha256` | 64-character lowercase hex | Regex `^[a-f0-9]{64}$` | Rejects non-hex characters or invalid lengths |
| `sha1` | 40-character lowercase hex | Regex `^[a-f0-9]{40}$` | Rejects non-hex characters or invalid lengths |
| `md5` | 32-character lowercase hex | Regex `^[a-f0-9]{32}$` | Rejects non-hex characters or invalid lengths |
| `filename` | File basename lowercase | Normalized path separators `/` and `\` | Traversal attack mitigation: uses `path.posix.basename` so `../../etc/shadow` becomes `shadow` |

---

## 2. Ingestion & Offline Feed Parsers

SentinelX is designed as an **offline-first SOC/SIEM**; all threat intelligence runs strictly without external internet dependencies.

### Supported Ingestion Formats:
1. **CSV Feeds:** Header-based (`value`, `type`, `severity`, `classification`, `confidence`, `tags`) or positional heuristics (`value`, `type`, `severity`). Escapes commas and quotes according to RFC 4180.
2. **JSON Feeds:** Array of indicator objects with optional classification, severity, MITRE techniques, confidence, and tags.
3. **STIX 2.1 Bundles:** Standard JSON bundles containing indicator objects with pattern extraction for:
   - `[ipv4-addr:value = '...']`
   - `[ipv6-addr:value = '...']`
   - `[domain-name:value = '...']`
   - `[url:value = '...']`
   - `[file:hashes.'SHA-256' = '...']`
   - `[file:hashes.'SHA-1' = '...']`
   - `[file:hashes.'MD5' = '...']`
   - `[file:name = '...']`

### Deduplication:
All indicators are uniquely identified by a compound unique index on `(type, normalizedValue)`. Re-importing existing indicators updates metadata (`lastSeen`, `feedId`, `confidence`, `severity`, `updatedBy`) rather than duplicating records.

---

## 3. Real-Time Telemetry Correlation & Enrichment

1. **Event Ingestion Pipeline:**
   - In `ingestionService.ts`, incoming security events pass through `enrichEventWithThreatIntel(event)`.
   - Candidate observables are extracted from host IP, network connection details, process execution hashes, process names, and file operations.
   - Observables are matched against active, non-expired indicators (`status == 'active'` and `expiresAt > now || expiresAt == null`).
   - Private and loopback IP addresses are suppressed from threat matching to eliminate false alarms on internal communications.
   - Matches are attached directly to `event.threat_intel_matches`. Re-enrichment deduplicates against already attached `indicatorId`s to guarantee idempotency.
   - Every unique match is asynchronously recorded in the persistent `ThreatIntelMatchLog` collection.
   - Real-time matches broadcast a `threat-intel:match` WebSocket event to connected SOC analysts.

2. **Alert Enrichment:**
   - Alerts derive observables from `trigger_summary` and forensic `evidence` arrays.
   - Matches update the alert document and increment indicator match counts and `lastMatchedAt` timestamps.

---

## 4. API Endpoints & RBAC Protection

| HTTP Method | Route | Permission Module | Required Permission | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/threat-intel/overview` | `iocs` | `READ` | Aggregate statistics (active IOCs, 24h matches, breakdowns) |
| `GET` | `/api/v1/threat-intel/indicators/lookup` | `iocs` | `READ` | Instant observable lookup and reputation score |
| `GET` | `/api/v1/threat-intel/indicators/export` | `iocs` | `READ` | Export filtered indicators as CSV or JSON |
| `POST` | `/api/v1/threat-intel/indicators/bulk-delete` | `iocs` | `DELETE` | Bulk deletion of indicators by ID array |
| `PATCH` | `/api/v1/threat-intel/indicators/bulk-status` | `iocs` | `UPDATE` | Bulk status updates (active, expired, revoked, false_positive) |
| `GET` | `/api/v1/threat-intel/indicators` | `iocs` | `READ` | Paginated search and multi-criteria filtering |
| `POST` | `/api/v1/threat-intel/indicators` | `iocs` | `CREATE` | Manual IOC entry |
| `GET` | `/api/v1/threat-intel/indicators/:id` | `iocs` | `READ` | Detailed IOC dossier and correlated alerts |
| `PATCH` | `/api/v1/threat-intel/indicators/:id` | `iocs` | `UPDATE` | Update indicator severity, confidence, or status |
| `POST` | `/api/v1/threat-intel/indicators/:id/notes` | `iocs` | `UPDATE` | Append analyst notes to an indicator dossier |
| `DELETE` | `/api/v1/threat-intel/indicators/:id` | `iocs` | `DELETE` | Delete indicator from database |
| `GET` | `/api/v1/threat-intel/feeds` | `iocs` | `READ` | List configured threat feeds and sync status |
| `POST` | `/api/v1/threat-intel/feeds/import` | `iocs` | `CREATE` | Upload/import offline CSV, JSON, or STIX feeds |
| `GET` | `/api/v1/threat-intel/enrichments` | `iocs` | `READ` | Query persistent telemetry match audit logs |

---

## 5. Audit Logging

All indicator mutations (create, update, delete, bulk delete, bulk status change, feed import, and export) write structured records to `AuditLog`:
- `THREAT_INTEL_IOC_CREATED`
- `THREAT_INTEL_IOC_UPDATED`
- `THREAT_INTEL_IOC_DELETED`
- `THREAT_INTEL_IOC_BULK_DELETED`
- `THREAT_INTEL_IOC_BULK_UPDATED`
- `THREAT_INTEL_FEED_IMPORTED`
- `THREAT_INTEL_IOC_EXPORTED`
