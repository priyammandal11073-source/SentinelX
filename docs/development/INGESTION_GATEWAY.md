# SentinelX — Event Ingestion Gateway & Endpoint Registration

## 1. Overview & Architecture

The **Event Ingestion Gateway** serves as SentinelX's telemetry reception plane, providing high-throughput, secure, authenticated ingestion of normalized security events from distributed endpoint monitoring agents into the MongoDB persistence layer.

```
                      +------------------------------------------+
                      |         Distributed Monitored Hosts       |
                      |   (Windows / Linux Endpoint Agents)      |
                      +------------------------------------------+
                                           |
                           Registration &  |  Batch Ingestion (HTTP 202)
                           Telemetry Flow  |  Headers:
                                           |    X-SentinelX-Agent-ID: agt_*
                                           |    X-SentinelX-Agent-Key: agk_live_*
                                           v
                      +------------------------------------------+
                      |          SentinelX API Gateway           |
                      |   - Agent Authentication Middleware      |
                      |   - Token Bucket Rate Limiter (429)      |
                      |   - CES v1.0.0 Normalizer & Validator    |
                      +------------------------------------------+
                                           |
                               Unordered Bulk Write
                               ordered: false
                               (Catches Duplicate code 11000)
                                           v
                      +------------------------------------------+
                      |              MongoDB Layer               |
                      |  - endpoints                             |
                      |  - agents                                |
                      |  - log_sources                           |
                      |  - enrollment_tokens                     |
                      |  - security_events (Compound Unique Idx) |
                      +------------------------------------------+
```

---

## 2. Cryptographic Credentials & Enrollment Flow

### 2.1 Single-Use Enrollment Tokens
- **Generation:** Administrators create enrollment tokens via `POST /api/v1/agents/tokens` (requires `ADMIN` role).
- **Format:** High-entropy string prefixed with `set_` (e.g., `set_9a8b7c6d5e...`).
- **Storage:** The server hashes the token using **SHA-256** and persists only `token_hash`. The plaintext token is returned to the administrator exactly once.
- **Consumption:** When an agent invokes `POST /api/v1/agents/register` with the token, the token is verified for expiration (`expires_at > now`) and marked `is_used: true`. Any subsequent registration attempt with the same token is rejected with `401 ENROLLMENT_TOKEN_INVALID`.

### 2.2 Agent Authentication Credentials
- **Public Agent Identifier:** `agent_id` format `agt_<16_hex_chars>` (e.g., `agt_9b1deb4d3b7d459`).
- **Agent API Key:** Plaintext key generated upon registration prefixed with `agk_live_` (e.g., `agk_live_e3b0c44298fc1c14...`).
- **Storage:**
  - `auth.key_prefix`: First 9 characters (`agk_live_`) used for indexing.
  - `auth.api_key_hash`: 64-character SHA-256 hex hash.
  - **Plaintext API keys are never stored in the database.**
- **Header Protocol:**
  Every authenticated agent request requires:
  - `X-SentinelX-Agent-ID: agt_*`
  - `X-SentinelX-Agent-Key: agk_live_*`
- **Revocation:**
  Administrators can revoke compromised agents via `POST /api/v1/agents/:id/revoke`. Revoked agents are blocked immediately with `401 AGENT_REVOKED`.
- **Key Rotation:**
  Agents can rotate credentials via `POST /api/v1/agents/rotate-key`. The previous key is invalidated and a new plaintext key is returned.

---

## 3. Database Collections & Indexing Strategy

### 3.1 `endpoints`
Monitored physical and virtual assets.
- `endpoint_id`: Unique slug (`ep_windows_win11eng01`).
- `hostname`: Machine hostname.
- `os_family`: `'windows' | 'linux' | 'darwin'`.
- `os_details`: Platform, release, build, architecture.
- `network_interfaces`: Interface name, MAC, IPv4, IPv6.
- `active_agent_id`: References `agents._id`.
- `indexes`:
  - `{ endpoint_id: 1 }` (Unique)
  - `{ hostname: 1 }`
  - `{ last_seen_at: -1, criticality: 1 }`

### 3.2 `agents`
Software agent instances and health.
- `agent_id`: Unique public string (`agt_*`).
- `endpoint_id`: References `endpoints._id`.
- `status`: `'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'REVOKED'`.
- `auth`: Cryptographic hashes, enrollment, and revocation metadata.
- `health`: CPU usage, RAM usage, spool queue depth, events sent, batches sent, last batch time.
- `indexes`:
  - `{ agent_id: 1 }` (Unique)
  - `{ "auth.key_prefix": 1 }`
  - `{ status: 1, last_heartbeat_at: -1 }`

### 3.3 `log_sources`
Telemetry channels configured for an agent.
- `source_id`: Unique string (`src_windows_agt_*`).
- `agent_id`: References `agents._id`.
- `provider`: Telemetry provider (e.g., `Microsoft-Windows-Security-Auditing`).
- `channel`: Event channel (e.g., `Security`, `/var/log/audit/audit.log`).
- `filter_rules`: Included/excluded event IDs, flush intervals, max batch sizes.
- `indexes`:
  - `{ agent_id: 1, channel: 1 }` (Unique compound index)
  - `{ is_enabled: 1 }`

### 3.4 `enrollment_tokens`
Administrator-issued single-use tokens.
- `token_hash`: SHA-256 hash of token.
- `expires_at`: Expiration timestamp.
- `is_used`: Single-use boolean flag.
- `indexes`:
  - `{ token_hash: 1 }` (Unique)
  - `{ is_used: 1, expires_at: 1 }`

### 3.5 `security_events`
Telemetry adhering to Common Event Schema v1.0.0.
- `event_uuid`: Globally unique UUIDv4.
- `source_record_id`: OS event sequence/record number.
- `@timestamp`: OS occurrence timestamp in UTC.
- `ingested_at`: Server reception timestamp in UTC.
- `event`: Numeric code, action slug, category, severity, provider, channel.
- `host`: Hostname, IP, OS.
- `user`: Target username, domain, SID/UID, logon type.
- `process`: Executable name, path, command line, PID, parent PID, hash.
- `network`: Source IP/port, destination IP/port, protocol.
- `message`: Descriptive event summary.
- `source_data`: Platform-specific fields (Windows status/substatus, Linux syscalls).
- `raw`: Unmodified raw payload.
- `metadata`: Batch ID, agent version, normalization stamp.
- **Indexes**:
  - `{ event_uuid: 1 }` (Unique)
  - `{ agent_id: 1, source_record_id: 1, "@timestamp": 1 }` (**Compound Unique Deduplication Index**)
  - `{ "@timestamp": -1, "event.code": 1 }`
  - `{ "@timestamp": -1, "host.hostname": 1 }`
  - `{ "@timestamp": -1, "user.name": 1 }`

---

## 4. Deduplication & Batch Ingestion Mechanism

### 4.1 Ingestion Endpoint: `POST /api/v1/events/ingest`
- **Authentication:** `X-SentinelX-Agent-ID` and `X-SentinelX-Agent-Key`.
- **Payload Constraints:**
  - Maximum **100 events** per batch.
  - Maximum **2MB** payload size.
- **Return Code:** **HTTP 202 Accepted** (indicating acceptance and processing into persistence).

### 4.2 Unordered Bulk Persistence (`ordered: false`)
When an endpoint agent loses connectivity during network transport or experiences an HTTP timeout, it retransmits spooled batches. To guarantee that retries never produce duplicate database records or fail the entire batch:

1. MongoDB enforces the compound unique index:
   ```javascript
   { agent_id: 1, source_record_id: 1, "@timestamp": 1 }
   ```
2. The ingestion gateway invokes:
   ```typescript
   SecurityEvent.collection.insertMany(validDocuments, { ordered: false });
   ```
3. In `ordered: false` mode, MongoDB continues writing all valid, non-duplicate records.
4. When duplicate key errors (`code: 11000`) occur:
   - Duplicate documents are isolated via `err.writeErrors.filter(e => e.code === 11000)`.
   - The gateway separates `accepted_count`, `duplicate_count`, and `rejected_count`.
5. The gateway responds with HTTP 202:
   ```json
   {
     "success": true,
     "data": {
       "batch_id": "bch_91f83a20-b4d1-4198",
       "status": "ACCEPTED",
       "accepted_count": 98,
       "duplicate_count": 2,
       "rejected_count": 0,
       "processing_time_ms": 14
     }
   }
   ```

---

## 5. Agent Heartbeat & Telemetry Health

### 5.1 Endpoint: `POST /api/v1/agents/heartbeat`
Agents transmit telemetry health at regular intervals (default: 30 seconds):
- Telemetry transmitted: `cpu_usage_pct`, `ram_usage_mb`, `spool_queue_depth`, `total_events_sent`.
- **Dynamic Status Evaluation:**
  - `status === 'ONLINE'`: Normal resource consumption and queue depth.
  - `status === 'DEGRADED'`: Spool queue depth > 1000 or CPU usage > 80%.
  - `status === 'REVOKED'`: Agent permanently deactivated by administrator.
- Both the agent's `last_heartbeat_at` and endpoint's `last_seen_at` are refreshed in UTC.

---

## 6. Rate Limiting

The ingestion gateway applies an in-memory token-bucket rate limiter:
- Limit: **100 batches per 60-second window** per agent.
- Excess requests are rejected with **HTTP 429 Too Many Requests**, including a `Retry-After: 5` header and JSON response:
  ```json
  {
    "success": false,
    "error": {
      "code": "RATE_LIMIT_EXCEEDED",
      "message": "Agent rate limit exceeded. Please wait 5 seconds before retrying."
    }
  }
  ```

---

## 7. Verification & Automated Tests

Automated test suites validate all components against an isolated MongoDB instance:
- `apps/api/src/__tests__/enrollment.test.ts`: Admin token creation, expiry, reuse rejection, endpoint provisioning, and agent registration.
- `apps/api/src/__tests__/agentAuth.test.ts`: Header authentication, invalid keys, key rotation, and immediate revocation enforcement.
- `apps/api/src/__tests__/heartbeat.test.ts`: Periodic heartbeats, timestamp updates, and degradation thresholds.
- `apps/api/src/__tests__/ingestion.test.ts`: CES normalization, 100-event batch limits, compound index deduplication, partial duplicate batch acceptance, and analyst queries.

