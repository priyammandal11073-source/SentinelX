# SentinelX — Windows Endpoint Security Agent

The **SentinelX Windows Endpoint Agent** is a native Python telemetry collector engineered for Windows 10/11 and Windows Server environments. It extracts low-level OS security events, buffers them in a resilient transactional SQLite spool, and securely streams normalized batches to the SentinelX Ingestion Gateway under the Common Event Schema (CES v1.0.0).

---

## 1. Architecture & Telemetry Pipeline

```
 +-------------------------------------------------------------------------+
 |                      Windows Monitored Endpoint                         |
 |                                                                         |
 |  +--------------------------+       +--------------------------------+  |
 |  | Windows Event Log APIs   |       | Local SQLite Buffer Spool      |  |
 |  | (win32evtlog.EvtQuery)   | ----> | - agent_buffer.db (WAL Mode)   |  |
 |  | - Security (4624, 4625,  |       | - Transactional Checkpoints    |  |
 |  |             4688)        |       | - Backpressure Control         |  |
 |  | - System (7045)          |       +--------------------------------+  |
 |  +--------------------------+                        |                  |
 |                                                      v                  |
 |  +--------------------------+       +--------------------------------+  |
 |  | Heartbeat Telemetry      |       | Ingestion HTTP Client          |  |
 |  | - CPU / RAM / Spool Depth|       | - 100-event Batch Ingestion    |  |
 |  | - 30s Cadence            |       | - Exponential Backoff + Jitter |  |
 |  +--------------------------+       | - DPAPI-Encrypted Credentials  |  |
 |               |                     +--------------------------------+  |
 +---------------|--------------------------------------|------------------+
                 | (HTTP 200 ACK)                       | (HTTP 202 Accepted)
                 v                                      v
 +-------------------------------------------------------------------------+
 |                       SentinelX Ingestion Gateway                       |
 |  - Dedicated Agent Header Authentication (X-SentinelX-Agent-ID/Key)     |
 |  - Unordered Bulk Write Deduplication (MongoDB Compound Unique Index)   |
 +-------------------------------------------------------------------------+
```

---

## 2. Supported Windows Event Sources & Taxonomies

The collector incrementally monitors Windows Event Log channels using XPath queries:

| Event ID | Channel | Description | SentinelX Normalization (CES v1.0.0) |
|:---:|---|---|---|
| **4624** | Security | Successful Logon | `category: 'authentication'`, `action: 'logon-success'`, `severity: 'INFORMATIONAL'` |
| **4625** | Security | Failed Logon | `category: 'authentication'`, `action: 'logon-failed'`, `severity: 'MEDIUM'` |
| **4688** | Security | Process Creation | `category: 'process'`, `action: 'process-created'`, `severity: 'LOW'` |
| **7045** | System | Service Installation | `category: 'system'`, `action: 'service-installed'`, `severity: 'HIGH'` |
| *Other* | Any | Generic Event | Normalized with original System header properties and raw EventData dictionary |

---

## 3. Prerequisites & Environment Setup

- **Operating System:** Windows 10 (21H2+), Windows 11, Windows Server 2019/2022.
- **Python Version:** Python >= 3.10 (Tested on Python 3.14.1 64-bit).
- **Administrative Privileges:** Required to read the Windows `Security` event log.

### Virtual Environment Setup
```powershell
# Navigate to agent directory
cd agents/windows

# Initialize isolated Python virtual environment
py -m venv .venv

# Activate environment
.\.venv\Scripts\Activate.ps1

# Install core agent dependencies
pip install -r requirements.txt
```

---

## 4. Enrollment & Credential Storage

The agent uses a single-use enrollment handshake (`POST /api/v1/agents/register`) to provision credentials.

### Step 1: Obtain Enrollment Token
Generate an enrollment token in the SentinelX Web UI or via the API:
```http
POST /api/v1/agents/tokens
Authorization: Bearer <ADMIN_JWT>
```
Response provides a single-use token: `set_9a8b7c6d5e...`

### Step 2: Enroll the Agent
Run the enrollment command with the token:
```powershell
python -m sentinelx_agent enroll --token set_9a8b7c6d5e... --gateway http://127.0.0.1:3000
```

### Credential Protection (Windows DPAPI)
- **Zero Plaintext Credentials:** The returned `agent_api_key` (`agk_live_*`) is encrypted using **Windows Data Protection API (DPAPI)** (`win32crypt.CryptProtectData`).
- **Storage:** Persisted to `.credentials.enc` in the agent's data directory.
- **Access Control:** Only accessible by the Windows user account or LocalSystem context that performed enrollment. Plaintext keys are never logged or stored in plain SQLite.

---

## 5. Running the Agent

### Interactive / Foreground Mode
```powershell
# Run the agent in the foreground with console logging
python -m sentinelx_agent run

# Specify custom configuration file
python -m sentinelx_agent run --config C:\ProgramData\SentinelX\agent_config.json
```

### Checking Agent Status
```powershell
python -m sentinelx_agent status
```
Outputs:
```text
========================================
 SentinelX Windows Endpoint Agent Status
========================================
Agent Version:     1.0.0
Data Directory:    C:\Users\<user>\.sentinelx
Gateway URL:       http://127.0.0.1:3000
Credentials Path:  C:\Users\<user>\.sentinelx\.credentials.enc
Registration:      ENROLLED
Agent ID:          agt_9b1deb4d3b7d459
Key Prefix:        agk_live_...
Spool DB:          ONLINE (0.04 MB)
Buffered Pending:  0 events
In-Flight Events:  0 events
Total History:     1420 events
Channel Checkpoints:
  - Security: record 849205
  - System: record 5120
========================================
```

### Testing Connection
```powershell
python -m sentinelx_agent test-connection --gateway http://127.0.0.1:3000
```

### Windows Service Integration
The agent includes a native Windows Service framework (`win32serviceutil`):
```powershell
# Install as Windows Service (Run as Administrator)
python -m sentinelx_agent.service.win_service install

# Start the service
python -m sentinelx_agent.service.win_service start

# Stop the service
python -m sentinelx_agent.service.win_service stop

# Remove the service
python -m sentinelx_agent.service.win_service remove
```

---

## 6. Local SQLite Spool & Crash Resilience

The agent buffers all events in a transactional local SQLite database (`agent_buffer.db`):

- **Write-Ahead Logging (WAL Mode):** High concurrency, robust crash recovery, and atomic transactions.
- **Checkpoints:** Each channel maintains a persistent watermark in the `checkpoints` table. Even across hard reboots or power loss, the agent resumes from the exact record ID.
- **In-Flight Recovery:** Any events marked `IN_FLIGHT` that did not receive confirmation prior to an abrupt termination are automatically recovered back to `PENDING` on startup.
- **Storage Limits & Backpressure:**
  - Configurable `max_spool_events` (default: 50,000 events).
  - If the spool reaches capacity due to an extended network outage, collection pauses to apply backpressure until the network recovers and batches are transmitted. Events are **never silently discarded**.
- **Idempotency & Deduplication:** Retried batches preserve event UUIDs and record numbers. When re-sent, the SentinelX Gateway accepts newly received events and reports duplicates without data duplication.

---

## 7. Configuration Reference

Configuration can be specified via JSON/YAML or environment variables:

| Setting | Environment Variable | Default | Description |
|---|---|---|---|
| `gateway_url` | `SENTINELX_GATEWAY_URL` | `http://127.0.0.1:3000` | Ingestion Gateway URL. Remote endpoints require HTTPS. |
| `data_dir` | `SENTINELX_DATA_DIR` | `%ProgramData%\SentinelX` or `~/.sentinelx` | Directory for SQLite spool and DPAPI credentials. |
| `heartbeat_interval_sec` | `SENTINELX_HEARTBEAT_INTERVAL` | `30` | Cadence in seconds for transmitting telemetry health. |
| `max_batch_size` | `SENTINELX_MAX_BATCH_SIZE` | `50` | Maximum events per transmission batch (gateway ceiling is 100). |
| `max_spool_events` | `SENTINELX_MAX_SPOOL_EVENTS` | `50000` | Maximum events buffered before backpressure pauses collection. |
| `verify_tls` | `SENTINELX_VERIFY_TLS` | `true` | Enforces TLS certificate verification. Plain HTTP allowed only for localhost. |
| `log_level` | `SENTINELX_LOG_LEVEL` | `INFO` | Logging severity (`DEBUG`, `INFO`, `WARNING`, `ERROR`). |

---

## 8. Troubleshooting & Known Limitations

1. **Access Denied to Security Log:**
   - *Symptom:* `Access denied to channel 'Security'`.
   - *Cause:* Reading the Windows `Security` event log requires elevated/administrative permissions.
   - *Fix:* Run the command prompt or service with Administrator privileges (`Run as Administrator`).
2. **Missing Ingestion Gateway Credentials:**
   - *Symptom:* `No valid credentials found`.
   - *Fix:* Run `sentinelx-agent enroll --token <token>` before starting the runtime.
3. **Plaintext HTTP on Remote Hosts Blocked:**
   - *Symptom:* `Plaintext HTTP is only permitted for local development`.
   - *Fix:* Ensure the remote gateway URL starts with `https://` with a valid TLS certificate.
