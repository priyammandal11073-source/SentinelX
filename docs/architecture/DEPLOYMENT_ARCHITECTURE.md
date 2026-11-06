# SentinelX — Deployment Architecture Specification

## 1. Overview & Phased Deployment Strategy

SentinelX employs a two-tier phased deployment strategy:
1. **Initial Phase (Local Development Environment):** Native process execution on a single **Windows 11** workstation. This configuration enables rapid iterative development, instantaneous Hot Module Replacement (HMR), low memory footprint, and direct access to native Windows Security Event Logs via Win32 APIs without virtualization barriers.
2. **Future Phase (Containerized & Multi-Endpoint Environment):** Multi-container deployment managed via **Docker Compose** with TLS-terminated remote ingestion gateways supporting multiple distributed Windows and Linux endpoints.

> **Important Architectural Boundary:** The local environment described in Section 2 represents the active implementation target for Phase 1. The containerized multi-node architecture described in Section 3 represents planned future engineering and is not claimed as currently implemented.

---

## 2. Initial Local Development Environment (Windows 11)

In the initial implementation, all server components and the monitored endpoint agent execute directly on the developer's Windows 11 workstation.

### 2.1 Local Topology Diagram

```mermaid
graph TD
    subgraph "Windows 11 Host Operating System (Local Machine)"
        OS_AUDIT["Windows Security Auditing Subsystem<br/>(Security EventLog: 4624, 4625, 4688)"]
        
        subgraph "Endpoint Agent Process"
            AGENT_PROC["SentinelX Python Agent<br/>(python agent.py)"]
            SQLITE_DB[("Local SQLite Spool<br/>agent_buffer.db")]
            AGENT_PROC <--> SQLITE_DB
        end

        subgraph "Application & Ingestion Tier"
            NODE_PROC["Node.js Application Server<br/>(Express.js + Socket.IO)<br/>Port: 3000"]
        end

        subgraph "Detection & Correlation Tier"
            PY_DET_PROC["Python Detection Service<br/>(FastAPI + Uvicorn)<br/>Port: 8000"]
        end

        subgraph "Data Persistence Tier"
            MONGO_SVC[("MongoDB 7.0+ Community<br/>Port: 27017")]
        end

        subgraph "Analyst Presentation Tier"
            VITE_DEV["Vite Dev Server (HMR)<br/>Port: 5173"]
            BROWSER["Analyst Web Browser<br/>(Chrome / Edge / Firefox)"]
            VITE_DEV --> BROWSER
        end

        %% Connections
        OS_AUDIT -->|Win32 API Read| AGENT_PROC
        AGENT_PROC -->|HTTP / Loopback POST<br/>http://127.0.0.1:3000/api/v1/events/ingest| NODE_PROC
        NODE_PROC -->|TCP Wire Protocol| MONGO_SVC
        NODE_PROC -->|HTTP POST Webhook<br/>http://127.0.0.1:8000/internal/detect/batch| PY_DET_PROC
        PY_DET_PROC -->|HTTP POST Alert<br/>http://127.0.0.1:3000/api/v1/alerts/internal| NODE_PROC
        BROWSER -->|REST API & WSS<br/>http://localhost:3000| NODE_PROC
    end
```

### 2.2 Local Process & Port Allocation Matrix

| Component | Execution Mode | Host Port | Network Binding | Process Identity / Environment |
|---|---|:---:|:---:|---|
| **React Web Client** | `npm run dev` (Vite) | `5173` | `127.0.0.1` | Node.js process with Hot Module Replacement (HMR). |
| **Application & Ingestion API** | `npm run dev` (`tsx`/`nodemon`) | `3000` | `127.0.0.1` | Node.js v20+ LTS TypeScript runtime. |
| **Detection Service** | `uvicorn app.main:app --reload` | `8000` | `127.0.0.1` | Python 3.11+ virtual environment (`venv`). |
| **Windows Monitoring Agent**| `python agent.py` | None | Outbound only | Elevated Python process with `SeSecurityPrivilege`. |
| **MongoDB Database** | `docker compose -f docker-compose.db.yml up -d` | `27017` | `127.0.0.1` | MongoDB 7.0+ Community in Docker with persistent named volume `sentinelx_mongo_data`. |

### 2.3 Local Environment Configuration
All local processes receive their configuration from local `.env` files (excluded from Git):
- `apps/api/.env`: Defines `PORT=3000`, `MONGO_URI=mongodb://127.0.0.1:27017/sentinelx`, `JWT_SECRET`, `INTERNAL_SERVICE_KEY`.
- `services/detection/.env`: Defines `PORT=8000`, `INTERNAL_SERVICE_KEY`, `APP_API_URL=http://127.0.0.1:3000`.
- `agents/windows/config.json`: Defines `ingestion_url=http://127.0.0.1:3000/api/v1`, `agent_id`, `agent_api_key`.

---

## 3. Future Deployment Architecture (Containerized & Multi-Endpoint)

In subsequent phases (Phase 5), the server-side platform will be packaged into a multi-container Docker Compose configuration, supporting secure remote telemetry collection from distributed endpoints across corporate subnets or cloud environments.

### 3.1 Future Architecture Topology Diagram

```mermaid
graph TD
    subgraph "External Monitored Endpoints"
        WIN_REMOTE["Remote Windows 11 Endpoint<br/>(SentinelX Python Agent)"]
        LIN_REMOTE["Remote Linux Server<br/>(SentinelX Linux Agent)"]
    end

    subgraph "SentinelX Platform Network (Docker Compose Boundary)"
        subgraph "Public Ingress / DMZ"
            PROXY["Reverse Proxy & TLS Termination<br/>(Nginx / Traefik)<br/>Ports: 80 / 443 (HTTPS & WSS)"]
        end

        subgraph "Internal Application Network"
            API_CONTAINER["SentinelX Core API Container<br/>(Node.js + Express + Ingestion)<br/>Port: 3000 (Internal)"]
            DET_CONTAINER["SentinelX Detection Service Container<br/>(Python + FastAPI)<br/>Port: 8000 (Internal)"]
            WEB_CONTAINER["Static Web Server Container<br/>(Nginx serving built React SPA)"]
        end

        subgraph "Internal Database Network"
            MONGO_CONTAINER[("MongoDB 7.0+ Container<br/>Persistent Docker Volume<br/>Port: 27017 (Internal)")]
        end
    end

    subgraph "Analyst Workstation"
        ANALYST_BROWSER["Analyst Browser<br/>(HTTPS / WSS to https://soc.sentinelx.local)"]
    end

    %% Remote Agent Ingestion
    WIN_REMOTE -->|TLS 1.3 HTTPS POST<br/>X-SentinelX-Agent-Key| PROXY
    LIN_REMOTE -->|TLS 1.3 HTTPS POST<br/>X-SentinelX-Agent-Key| PROXY
    
    %% Ingress Routing
    PROXY -->|Route /api/v1/*| API_CONTAINER
    PROXY -->|Route /socket.io/*| API_CONTAINER
    PROXY -->|Route /* (Static Assets)| WEB_CONTAINER

    %% Internal Communication
    API_CONTAINER -->|Internal Bridge Network| MONGO_CONTAINER
    API_CONTAINER -->|HTTP POST /internal/detect/*| DET_CONTAINER
    DET_CONTAINER -->|HTTP POST /api/v1/alerts/*| API_CONTAINER
    DET_CONTAINER -.->|Read Active Rules/IOCs| MONGO_CONTAINER

    %% Analyst Access
    ANALYST_BROWSER -->|HTTPS REST & WSS| PROXY
```

### 3.2 Key Characteristics of Future Production Architecture
1. **Network Segmentation:** Three isolated Docker networks:
   - `frontend-net`: Mediates traffic between reverse proxy, web client, and API.
   - `backend-net`: Connects API container and Python detection container.
   - `db-net`: Restricts MongoDB access strictly to the API and Detection services; database ports are not published to the host.
2. **TLS 1.3 & Reverse Proxy Termination:** Nginx or Traefik terminates TLS certificates for all public agent and analyst connections, proxying clean HTTP/1.1 traffic internally.
3. **Persistent Volume Strategy:** Docker named volumes for MongoDB (`mongo_data:/data/db`) guarantee data retention across container lifecycles and rebuilds.

---

## 4. End-to-End Operational Workflows

### 4.1 Alert Generation Workflow Diagram

The following diagram details the internal detection and alert generation workflow when an event arrives at the detection engine:

```mermaid
flowchart TD
    START(["Normalized Batch Received<br/>POST /internal/detect/batch"]) --> PARSE["Parse & Validate Batch<br/>Pydantic Models"]
    PARSE --> ITER["Iterate Over Events"]
    
    ITER --> EVAL_SINGLE{"Single-Event Rule<br/>Condition Met?"}
    EVAL_SINGLE -- Yes --> TAG_MITRE["Tag MITRE Technique & Severity"]
    EVAL_SINGLE -- No --> EVAL_WINDOW{"Sliding Window Rule<br/>Threshold Exceeded?"}
    
    EVAL_WINDOW -- Yes --> TAG_MITRE
    EVAL_WINDOW -- No --> EVAL_IOC{"Artifact Matches<br/>Active IOC Cache?"}
    
    EVAL_IOC -- Yes --> TAG_IOC["Tag IOC Metadata & Severity"] --> TAG_MITRE
    EVAL_IOC -- No --> NEXT_EVENT{"More Events in Batch?"}
    
    TAG_MITRE --> SYNTH["Synthesize Alert Object<br/>(Generate alert_id, link event IDs)"]
    SYNTH --> PUSH["POST /api/v1/alerts/internal<br/>(Node.js Application API)"]
    PUSH --> SAVE["Persist Alert in MongoDB<br/>(alerts collection)"]
    SAVE --> BROADCAST["Socket.IO Emit<br/>('alert:new' on /alerts namespace)"]
    BROADCAST --> NEXT_EVENT
    
    NEXT_EVENT -- Yes --> ITER
    NEXT_EVENT -- No --> RESPOND(["Return HTTP 200 OK<br/>Detection Batch Processed"])
```

### 4.2 Incident Investigation & Triage Workflow Diagram

The following diagram illustrates the complete analyst workflow from incoming alert notification to incident resolution and post-incident review:

```mermaid
flowchart TD
    ALRT_ARRIVE(["Alert Appears on SOC Dashboard<br/>(Socket.IO 'alert:new')"]) --> QUEUE["Alert Displayed in Triage Queue<br/>Status: NEW"]
    QUEUE --> ASSIGN["Analyst Assigns Alert to Self<br/>Status: UNDER_INVESTIGATION"]
    
    ASSIGN --> PIVOT["Analyst Pivots to Event Explorer<br/>Inspects surrounding host events (+/- 15 min)"]
    PIVOT --> CHECK_IOC["Query IOC Database & Check Artifacts"]
    
    CHECK_IOC --> VERDICT{"Is Activity Malicious?"}
    
    VERDICT -- No (Benign) --> FP_NOTE["Enter Mandatory Justification Note"]
    FP_NOTE --> CLOSE_FP["Update Status: CLOSED_FALSE_POSITIVE"]
    CLOSE_FP --> RULE_TUNE["Suggest Rule Tuning / Exclusion"]
    RULE_TUNE --> AUDIT_LOG_FP["Write Immutable Audit Record"] --> END_TRIAGE(["Triage Complete"])
    
    VERDICT -- Yes (Confirmed) --> ESCALATE["Click 'Escalate to Incident'"]
    ESCALATE --> CREATE_INC["System Creates Incident Record<br/>(e.g., INC-2026-0001)"]
    CREATE_INC --> LINK_EVID["Link Triggering Alerts & Evidence"]
    
    LINK_EVID --> TIMELINE["Reconstruct Chronological Timeline"]
    TIMELINE --> CONTAIN["Execute & Document Containment Actions"]
    CONTAIN --> REMEDIATE["Verify Threat Eradication & System Recovery"]
    
    REMEDIATE --> CLOSE_INC["Close Incident Case<br/>Status: CLOSED_RESOLVED"]
    CLOSE_INC --> PIR["Generate Post-Incident Review (PIR) Report"]
    PIR --> AUDIT_LOG_INC["Write Immutable Audit Record"] --> END_INC(["Incident Closed"])
```

---

## 5. Security Architecture & Boundary Matrix

SentinelX implements distinct security boundaries between its local prototype phase and its planned production deployment:

| Security Domain | Local Prototype Security (Phase 1 Baseline) | Production / Future Security (Phase 5 Target) |
|---|---|---|
| **Agent Authentication** | High-entropy 256-bit API keys validated via SHA-256 database hashes. | Per-agent API keys + Mutual TLS (mTLS) client certificate verification. |
| **API Authentication** | Signed JWT access tokens (15 min) + httpOnly refresh cookies (7 days). | Signed JWTs with refresh token rotation + hardware-bound WebAuthn/MFA. |
| **Transport Encryption** | HTTP on local loopback (`127.0.0.1`) / Self-signed development TLS. | Mandatory TLS 1.3 with automated certificate renewal (Let's Encrypt / Vault). |
| **Secrets Management** | Local `.env` files excluded from Git (`.gitignore`). | Docker Secrets / HashiCorp Vault / Cloud Secret Manager. |
| **Database Access** | Bounded strictly to `127.0.0.1:27017` with authentication enabled. | Isolated `db-net` Docker network; no published host ports; encrypted at rest. |
| **Input Validation** | 100% payload validation via Zod (Node.js) and Pydantic (Python). | Zod + Pydantic + Web Application Firewall (WAF) rate inspection. |
| **Output Encoding** | All dynamic log strings strictly HTML-escaped before DOM insertion. | Strict Content Security Policy (CSP) + trusted types enforcement. |
| **Audit Logging** | Immutable, append-only `audit_logs` collection in MongoDB. | MongoDB audit trail mirrored to write-once-read-many (WORM) storage. |
