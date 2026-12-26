# SentinelX — Platform Installation & Deployment Guide

This document provides complete instructions for installing, configuring, and verifying the **SentinelX Security Operations & Threat Intelligence Platform** across containerized Docker and local native environments.

---

## 1. Architecture Overview & Deployment Topologies

SentinelX is designed as a **local-first, service-oriented architecture** that can be operated in two deployment topologies:

```mermaid
graph TD
    subgraph "Presentation Layer"
        WEB["React 18 SPA<br/>(Nginx Container / Vite Dev)<br/>Port: 80 / 5173"]
    end

    subgraph "Application Layer"
        API["SentinelX Core API<br/>(Node.js 20 + Express + Socket.IO)<br/>Port: 3000"]
    end

    subgraph "Detection Engine"
        DET["Detection Service<br/>(Python 3.11 + FastAPI + Uvicorn)<br/>Port: 8000"]
    end

    subgraph "Persistence Layer"
        MONGO[("MongoDB 7.0 Community<br/>Named Volume: sentinelx_mongo_data<br/>Port: 27017")]
    end

    subgraph "Telemetry Probes"
        AGENT["Windows Endpoint Agent<br/>(Win32 Event Log / pywin32)"]
    end

    WEB -->|HTTP REST / WebSocket| API
    API -->|Read/Write Wire Protocol| MONGO
    API -->|HTTP Event Batches| DET
    DET -->|Internal Webhook Alerts| API
    AGENT -->|Batch Ingestion POST /api/v1/events/ingest| API
```

| Topology | Best Suited For | Requirements |
|---|---|---|
| **Containerized (Docker Compose)** | Production-style local deployments, isolated testing, team demonstrations | Docker Desktop 24+ / Docker Compose v2 |
| **Hybrid Local (Native + DB)** | Active feature development, frontend HMR, debugging Python detection rules | Node.js 20+ LTS, Python 3.11+, Docker (for MongoDB only) |

---

## 2. System Prerequisites

### Hardware Requirements
- **CPU:** 4 physical cores recommended (x86_64 / AMD64)
- **Memory (RAM):** 8 GB minimum (16 GB recommended for full Docker multi-container stack)
- **Storage:** 10 GB free disk space for Docker images and MongoDB persistent volumes

### Software Prerequisites
- **Operating System:** Windows 10/11 (Pro/Enterprise for native agent auditing), Ubuntu 22.04+, or macOS 13+
- **Docker:** Docker Engine 24.0+ and Docker Compose v2.20+
- **Node.js (for native dev):** v20.x or v22.x LTS (`node --version`)
- **Python (for native dev):** Python 3.11+ (`python --version`)

---

## 3. Fast-Track Containerized Deployment (Recommended)

The entire SentinelX platform can be deployed in containers with a single command.

### Step 1: Clone Repository & Enter Directory
```bash
git clone https://github.com/priyammandal11073-source/SentinelX.git
cd SentinelX
```

### Step 2: Configure Environment Variables
Copy the baseline environment template:
```bash
# On Linux / macOS / Git Bash
cp .env.example .env

# On Windows PowerShell
Copy-Item .env.example .env
```

> [!IMPORTANT]
> In production environments, generate strong cryptographic keys for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, and `SETTINGS_ENCRYPTION_KEY` using `openssl rand -hex 32`.

### Step 3: Build & Start Services
Using Docker Compose directly:
```bash
# Build images and start all containers in detached mode
docker compose up -d --build
```
Or use the automated deployment scripts:
```powershell
# Windows PowerShell
.\scripts\deploy.ps1 -Build
```
```bash
# Linux / macOS
chmod +x scripts/*.sh
./scripts/deploy.sh docker
```

### Step 4: Seed Initial Database & Build Schema Indexes
Wait 10 seconds for the database and services to report healthy, then initialize baseline RBAC roles, default settings, compliance baselines, and database indexes:
```bash
# Execute seeding inside the API container
docker compose exec sentinelx-api npm run db:seed
docker compose exec sentinelx-api npm run db:indexes
```

### Step 5: Verify Service Health
Run the automated health diagnostic script:
```powershell
# Windows
.\scripts\healthcheck.ps1
```
```bash
# Linux / macOS
./scripts/healthcheck.sh
```

---

## 4. Native Windows Development Deployment

For developers working directly on the codebase with instantaneous hot reloading:

### Step 1: Start Isolated MongoDB Container
```powershell
npm run docker:db:up
```
*Alternatively: `docker compose -f docker-compose.db.yml up -d`*

### Step 2: Install Node.js Workspace Dependencies
```powershell
npm install
```

### Step 3: Set Up Python Detection Service Virtual Environment
```powershell
cd services/detection
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ../..
```

### Step 4: Seed Database & Initialize Indexes
```powershell
npm run db:seed
npm run db:indexes
```

### Step 5: Launch Services in Separate Terminals
- **Terminal 1 (Backend API):**
  ```powershell
  npm run dev:api
  ```
  *Listens on `http://localhost:3000`*

- **Terminal 2 (Detection Engine):**
  ```powershell
  cd services/detection
  .\.venv\Scripts\uvicorn app.main:app --reload --port 8000
  ```
  *Listens on `http://localhost:8000`*

- **Terminal 3 (Web SOC Portal):**
  ```powershell
  npm run dev:web
  ```
  *Listens on `http://localhost:5173`*

---

## 5. Initial Platform Access & Authentication

Once deployed, access the SentinelX Web Application:

| Endpoint | URL | Description |
|---|---|---|
| **Web SOC Interface (Docker)** | `http://localhost` | Production Nginx web server with built-in API proxy |
| **Web SOC Interface (Dev)** | `http://localhost:5173` | Vite development server with HMR |
| **Core API Gateway** | `http://localhost:3000/api/v1` | Express REST API & Ingestion gateway |
| **API Health Endpoint** | `http://localhost:3000/api/v1/health` | Service health status, uptime, and database metrics |
| **Detection Service** | `http://localhost:8000` | FastAPI detection service & rule evaluator |
| **Interactive API Docs** | `http://localhost:8000/docs` | Swagger / OpenAPI UI for detection engine |

### Default Administrative Credentials
- **Email / Username:** `admin@sentinelx.local` or `admin`
- **Initial Password:** `<SET_STRONG_ADMIN_PASSWORD>`

> [!WARNING]
> Upon initial login, navigate immediately to **Administration -> Settings** or the User Profile drawer to rotate the platform administrator password.

---

## 6. Service Management Commands Reference

| Action | Docker Compose Command | Helper Script (PowerShell / Bash) |
|---|---|---|
| **Start All Services** | `docker compose up -d` | `.\scripts\deploy.ps1` / `./scripts\deploy.sh` |
| **Stop All Services** | `docker compose down` | `.\scripts\deploy.ps1 -Down` / `./scripts\deploy.sh down` |
| **Rebuild Container Images** | `docker compose build` | `.\scripts\deploy.ps1 -Build` |
| **Stream Live Logs** | `docker compose logs -f` | `.\scripts\deploy.ps1 -Logs` / `./scripts\deploy.sh logs` |
| **Stream Specific Service** | `docker compose logs -f sentinelx-api` | `docker logs -f sentinelx-api` |
| **Container Status & Ports**| `docker compose ps` | `docker compose ps` |
| **Platform Health Check** | `curl http://localhost:3000/api/v1/health` | `.\scripts\healthcheck.ps1` |
| **Run API Tests** | `npm run test:api` | `npm run test:api` |
| **Verify Schema Indexes** | `npm run db:indexes` | `docker compose exec sentinelx-api npm run db:indexes` |
