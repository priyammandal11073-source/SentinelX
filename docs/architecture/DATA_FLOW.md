# SentinelX — End-to-End Data Flow & Event Lifecycle

## 1. Overview of the Security Event Pipeline

The SentinelX data pipeline processes telemetry across four operational boundaries: the **Monitored Endpoint**, the **Ingestion Gateway**, the **Detection Service**, and the **Analyst Presentation Layer**. This document provides an exhaustive, step-by-step technical breakdown of the 11-stage event lifecycle, detailing data transformations, persistence guarantees, error handling, duplicate prevention, and checkpointing mechanisms.

```mermaid
flowchart TD
    subgraph "Stage 1-3: Endpoint Collection & Buffering"
        E1["1. Windows Security Event Generated<br/>(EventLog Subsystem)"] --> E2["2. Python Agent Collects Event<br/>(Win32 EvtSubscribe / Polling)"]
        E2 --> E3["3. Agent Formats & Buffers Event<br/>(Local SQLite Spool)"]
    end

    subgraph "Stage 4-6: Ingestion, Validation & Storage"
        E3 -->|HTTPS Batch POST| E4["4. Agent Transmits Batch<br/>(Exponential Backoff & Jitter)"]
        E4 --> E5["5. Backend Authenticates & Validates<br/>(Agent Key + Zod Schema Validation)"]
        E5 -->|Translate to Common Schema| E6["6. Event Persisted in MongoDB<br/>(security_events collection)"]
    end

    subgraph "Stage 7-9: Detection, Correlation & Alerting"
        E6 -->|Asynchronous Webhook| E7["7. Batch Passed to Detection Service<br/>(POST /internal/detect/batch)"]
        E7 --> E8["8. Detection Rules & Sliding Windows Evaluated<br/>(Pattern match + IOC memory lookup)"]
        E8 -->|Condition Met| E9["9. Detection Engine Generates Alert<br/>(POST /api/v1/alerts/internal)"]
    end

    subgraph "Stage 10-11: Presentation, Triage & Incident Response"
        E9 --> E10["10. Real-Time Alert Pushed to Dashboard<br/>(Socket.IO WebSocket broadcast)"]
        E10 --> E11["11. Analyst Investigates & Escalates<br/>(Triage queue -> Incident Case -> Closure)"]
    end
```

---

## 2. Detailed 11-Stage Security Event Lifecycle

### Stage 1: Windows Endpoint Generates a Security Event
- **Trigger:** Operating system activity occurs on the monitored Windows 11 host (e.g., an unauthorized interactive logon attempt, an encoded PowerShell execution, or a new system service creation).
- **Subsystem:** Windows Event Log Subsystem (`EventLog` / `winevt`).
- **Data Generated:** The OS kernel or security auditing provider (`Microsoft-Windows-Security-Auditing`) records an event containing an Event ID (e.g., 4624, 4625, 4688), a sequential record number, a timestamp, and structured XML event data.

### Stage 2: Python Agent Collects the Event
- **Mechanism:** The SentinelX Python Agent runs as a background process utilizing native Windows APIs via `win32evtlog` / `winevt` (`EvtSubscribe` or polling cursor queries).
- **Checkpointing:** The agent maintains a persistent **Event Log Watermark Bookmark** in a local SQLite database (`last_record_id` and `last_record_timestamp`).
- **Processing:** The agent queries events where `RecordID > last_record_id`, ensuring no events are skipped upon agent restart.

### Stage 3: Agent Normalizes & Buffers the Event Locally
- **Local Normalization:** The agent extracts key parameters from the Windows XML string:
  - Subject and Target Usernames (`SubjectUserName`, `TargetUserName`)
  - Domain Name (`TargetDomainName`)
  - Process Name & Command Line (`NewProcessName`, `CommandLine`, `ParentProcessName`)
  - Network Attributes (`IpAddress`, `IpPort`, `LogonType`)
- **Local Spooling:** To protect against network outages or backend downtime, events are immediately written to a local **SQLite FIFO Spool Table**:
  ```sql
  CREATE TABLE event_spool (
      spool_id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_uuid TEXT UNIQUE,
      event_id INTEGER,
      payload_json TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'PENDING'
  );
  ```
- **Durability Guarantee:** Once committed to SQLite, the agent advances its Windows Event Log bookmark. Telemetry is safe even if the system loses power or network connectivity.

### Stage 4: Agent Sends the Event Batch to the Ingestion API
- **Batching Strategy:** The agent flushes events when the buffer reaches **50 events** or when the buffer timer reaches **5 seconds** (whichever occurs first).
- **Transport:** Outbound REST POST request to `/api/v1/events/ingest` (HTTP over local loopback `http://127.0.0.1:3000` during initial development; mandatory TLS 1.3 / HTTPS for remote network deployments).
- **Authentication Headers:**
  - `X-SentinelX-Agent-ID: agt_9b1deb4d3b7d459`
  - `X-SentinelX-Agent-Key: agk_sec_e4b10...`
- **Retry & Backoff:** If the backend returns HTTP 429, 5xx, or network timeouts, the batch remains marked as `PENDING` in SQLite. The agent applies exponential backoff with jitter:
  $$T_{\text{backoff}} = \min(60, 2^n + \text{random}(0, 2))$$

### Stage 5: Backend Authenticates and Validates the Agent
- **Authentication:** Ingestion middleware looks up `agent_id` in MongoDB `agents`, hashes the provided API key with SHA-256, and verifies against `api_key_hash`.
- **Status Check:** Verifies that agent status is `ONLINE` or `DEGRADED`. If `REVOKED`, returns HTTP 401 Unauthorized immediately.
- **Rate Limiting:** Enforces token-bucket rate limits (maximum 100 batches/minute per agent). Exceeding returns HTTP 429 with `Retry-After: 5`.
- **Schema Validation:** Ingestion controller validates incoming JSON payload against strict Zod schemas. Any malformed structure or unexpected fields are rejected with HTTP 400 Bad Request.

### Stage 6: Event is Normalized and Stored in MongoDB
- **Transformation:** Ingestion service translates the validated payload into the **SentinelX Common Event Schema**:
  - `@timestamp`: ISO-8601 timestamp from original OS event.
  - `received_at`: Server ingestion timestamp.
  - `event.code`: Windows Event ID (e.g., 4625).
  - `event.category`: Mapped category (`authentication`, `process`, `privilege`, `network`).
  - `host`: Hostname, IP, OS.
  - `user`: Normalized username, domain, logon type.
  - `process`: Command line, path, parent process.
  - `raw`: Full unmodified raw event payload for forensic proof.
- **Batch Persistence:** Written to MongoDB `security_events` using `insertMany({ ordered: false })`.
- **Idempotency & Duplicate Prevention:** Unique compound index on `{"agent_id": 1, "event.record_id": 1, "@timestamp": 1}` ensures retransmitted batches do not produce duplicate event records.
- **Acknowledgment:** Backend responds to Agent with HTTP 202 Accepted. The agent then deletes the acknowledged batch from its local SQLite spool.

### Stage 7: Event is Passed to the Detection Service
- **Dispatch:** Immediately following successful database insertion, the ingestion gateway forwards the normalized batch asynchronously to the Python Detection Service via HTTP POST:
  - Endpoint: `http://127.0.0.1:8000/internal/detect/batch`
  - Auth Header: `X-Internal-Service-Key: <secret_service_key>`
- **Decoupled Architecture:** The ingestion API does **not** await detection completion before acknowledging the agent. Detection runs concurrently without impacting ingestion latency.

### Stage 8: Detection Rules Evaluate the Event
- **Engine Execution:** The Python FastAPI detection engine receives the normalized batch.
- **Evaluation Pipelines:**
  1. **Single-Event Rule Matching:** Evaluates declarative conditions (e.g., `event.code == 4688 AND process.command_line CONTAINS '-enc'`).
  2. **Sliding-Window Stateful Aggregation:** In-memory sliding time windows track multi-event thresholds (e.g., grouping by `user.name` and counting `event.code == 4625 >= 5` within a 60-second window).
  3. **Real-Time IOC Matching:** Extracted network IPs, domain names, and process hashes are checked against the in-memory $O(1)$ set of active IOCs.
- **MITRE ATT&CK Enrichment:** Matched rules enrich the context with technique IDs (e.g., `T1110` for Brute Force, `T1059.001` for PowerShell) and severity classifications.

### Stage 9: Matching Rules Generate Alerts
- **Alert Synthesis:** The detection engine compiles an Alert object containing:
  - `alert_id`: Unique slug identifier (e.g., `alt_84b1f92a`).
  - `rule_id`: Identifier of the triggering detection rule.
  - `title`, `severity`: Alert classification (Critical, High, Medium, Low).
  - `trigger_event_ids`: Array of MongoDB `_id` references to the triggering events.
  - `mitre`: Tactics and Techniques array.
  - `status`: Default initialized to `NEW`.
- **Transmission:** Pushed to the Node.js backend via `POST /api/v1/alerts/internal`.
- **Persistence:** Application backend writes the record to MongoDB `alerts` collection.

### Stage 10: Relevant Alerts are Delivered to the SOC Dashboard
- **WebSocket Broadcast:** The Node.js application server emits a real-time event via Socket.IO:
  ```typescript
  io.of('/alerts').emit('alert:new', alertDocument);
  ```
- **Client Presentation:** Connected browser sessions receive the payload instantly (< 1.5 seconds from event ingestion).
- **Motion & Ticker:** React web console animates the incoming alert card using Motion for React (`transform: translate3d`, `opacity`), increments active severity counters, and triggers an optional auditory chime.

### Stage 11: Analysts Investigate and Manage Incidents
- **Triage:** Analyst reviews the alert card in the Alert Queue.
- **Forensic Pivoting:** Analyst clicks "Pivot to Event Explorer" to inspect surrounding events (+/- 15 minutes) on the affected host.
- **Disposition:**
  - *False Positive:* Analyst marks status as `CLOSED_FALSE_POSITIVE`, enters mandatory rationale, and triggers detection rule tuning.
  - *True Positive:* Analyst clicks "Escalate to Incident".
- **Incident Escalation:** System opens a formal Incident case (`INC-2026-0001`), links related alerts and evidence, assigns a Lead Responder, tracks SLA milestones, and records an immutable audit log entry.
- **Closure:** Once remediated, responder closes the case with a formal post-incident summary.

---

## 3. Detailed Data Flow Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Adversary as Threat Actor
    participant WinHost as Windows 11 Host
    participant Agent as Python Agent
    participant Spool as SQLite Spool
    participant Ingest as Node.js Ingestion API
    participant DB as MongoDB 7.0+
    participant DetEng as Python Detection Service
    participant AppAPI as Node.js App API
    participant SIO as Socket.IO Server
    participant Analyst as SOC Analyst (React UI)

    Adversary->>WinHost: Trigger Suspicious Action (e.g. 5 Failed Logons)
    WinHost->>Agent: Event Published (Event ID 4625)
    Agent->>Agent: Extract XML, Parse Fields
    Agent->>Spool: INSERT into event_spool (Status: PENDING)
    Agent->>Spool: Read Unsent Batch (50 items)
    Agent->>Ingest: HTTPS POST /api/v1/events/ingest (Batch, Agent Key)
    
    Ingest->>Ingest: Authenticate Agent & Verify Rate Limit
    Ingest->>Ingest: Validate Schema with Zod & Normalize
    Ingest->>DB: insertMany(security_events)
    Ingest-->>Agent: HTTP 202 Accepted (Batch Ack)
    Agent->>Spool: DELETE from event_spool WHERE id IN (...)

    par Asynchronous Detection Flow
        Ingest->>DetEng: POST /internal/detect/batch (Normalized Events)
        DetEng->>DetEng: Evaluate Rules & Check Sliding Windows
        DetEng->>DetEng: O(1) IOC Hash Matcher Check
        Note over DetEng: Condition Satisfied: 5 Failures / 60s<br/>Rule: BRUTE_FORCE_DETECTED (T1110)
        DetEng->>AppAPI: POST /api/v1/alerts/internal (Alert Payload)
        AppAPI->>DB: save(Alert)
        AppAPI->>SIO: emit("alert:new", Alert)
        SIO-->>Analyst: WebSocket Push: Alert Arrived
    end

    Analyst->>AppAPI: GET /api/v1/alerts/:id (Inspect Details)
    AppAPI-->>Analyst: Return Alert Context & Triggering Events
    Analyst->>AppAPI: POST /api/v1/alerts/:id/escalate (Escalate to Incident)
    AppAPI->>DB: Create Incident Record & Update Alert Status
    AppAPI->>DB: Log Audit Entry (INCIDENT_CREATED)
    AppAPI-->>Analyst: Incident Case Created (INC-2026-0001)
```

---

## 4. Error Handling, Checkpointing & Duplicate Prevention

### 4.1 Checkpointing Strategy
- **Agent Watermark:** The Windows agent stores the highest processed `RecordNumber` in SQLite. On startup, queries use `RecordNumber > :last_watermark`.
- **Database Insertion Watermark:** The detection engine maintains an in-memory high-watermark timestamp. If the detection engine restarts, it queries MongoDB for events where `@timestamp >= last_processed_watermark`, resuming processing without telemetry loss.

### 4.2 Duplicate Prevention (Deduplication)
- Telemetry retransmissions (e.g., network dropping the HTTP 202 response after database write) are prevented from creating duplicate records via a **Compound Unique Index** in MongoDB:
  ```javascript
  db.security_events.createIndex(
    { "agent_id": 1, "event.record_id": 1, "@timestamp": 1 },
    { unique: true }
  );
  ```
- If a batch contains previously inserted events, MongoDB returns duplicate key errors on those specific records while inserting the remainder (`ordered: false`). The Ingestion API handles this gracefully, returning HTTP 202 without raising an error to the agent.

### 4.3 Backpressure & Rate Limiting
- Agents adhere strictly to HTTP 429 `Retry-After` headers.
- If the agent's local SQLite spool reaches **50,000 events** (~60MB disk space), non-security informational events are dropped first to prioritize critical security events (4624/4625/4688), and a local administrative alert is logged.
