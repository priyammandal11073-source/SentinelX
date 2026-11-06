# SentinelX — Local Development Setup Guide

This guide provides instructions for setting up, running, and verifying the SentinelX development environment on a local workstation.

---

## 1. Prerequisites

Ensure the following tools and runtimes are installed on your workstation:

| Component | Minimum Version | Verified Version | Purpose |
|---|---|---|---|
| **Node.js** | `>= 20.0.0` (LTS) | `v26.13.0` | Backend API and Frontend web tooling |
| **npm** | `>= 10.0.0` | `11.20.0` | Monorepo package management and workspace orchestration |
| **Python** | `>= 3.11.0` | `3.14.1` | Detection service and telemetry correlation engine |
| **Docker & Compose** | `>= 24.0.0` | Docker CLI `29.5.3` / Compose `v5.1.4` | Local containerized MongoDB Community Server |
| **Git** | `>= 2.30.0` | Latest | Branching and version control |

---

## 2. Repository Architecture & Branching

SentinelX uses a Git branching workflow:
- `main`: Production-ready releases.
- `develop`: Integration branch for completed feature branches.
- `feature/<name>`: Focused development branches created from `develop`.

```bash
# Clone the repository
git clone https://github.com/PriyanshuLathiar/SentinelX.git
cd SentinelX

# Ensure working on the appropriate feature branch
git checkout feature/application-scaffolding
```

### Monorepo Structure

```
SentinelX/
├── .env.example                 # Root environment template
├── docker-compose.db.yml        # Local MongoDB Community Server provisioning
├── package.json                 # Monorepo workspace configuration
├── apps/
│   ├── api/                     # Node.js / Express backend API
│   │   ├── src/                 # TypeScript source code
│   │   ├── .env.example         # API environment template
│   │   └── package.json
│   └── web/                     # React + Vite frontend application shell
│       ├── src/                 # React components, layout, pages
│       ├── .env.example         # Web environment template
│       └── package.json
├── services/
│   └── detection/               # Python / FastAPI threat detection engine
│       ├── app/                 # FastAPI application and health routers
│       ├── .env.example         # Detection service environment template
│       └── requirements.txt
├── agents/
│   └── windows/                 # Placeholder for future Windows endpoint agent
└── docs/                        # Architecture, database, UI/UX, and setup documentation
```

---

## 3. Local Database Provisioning (MongoDB)

SentinelX uses MongoDB 7.0 Community Edition provisioned via Docker Compose.

### 3.1 Start MongoDB

```bash
# Start MongoDB in detached mode
docker compose -f docker-compose.db.yml up -d

# Verify container status and health
docker compose -f docker-compose.db.yml ps
```

The container binds strictly to loopback (`127.0.0.1:27017`) and uses a named Docker volume (`sentinelx_mongo_data`) to ensure data persists across container restarts.

### 3.2 Inspect Logs

```bash
docker compose -f docker-compose.db.yml logs -f sentinelx-mongodb
```

### 3.3 Stop Database

```bash
docker compose -f docker-compose.db.yml down
```

---

## 4. Backend API Setup (`apps/api`)

### 4.1 Install Dependencies

From the workspace root or inside `apps/api`:

```bash
# From repository root
npm install

# Or specifically for api
cd apps/api
npm install
```

### 4.2 Configure Environment

Create `.env` inside `apps/api/` based on `.env.example`:

```bash
cp apps/api/.env.example apps/api/.env
```

Default local configuration:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://sentinelx_admin:sentinelx_dev_secret_2026@127.0.0.1:27017/sentinelx?authSource=admin
CORS_ORIGIN=http://localhost:5173
LOG_LEVEL=info
```

### 4.3 Run in Development Mode

```bash
# From repository root
npm run dev:api

# Or from apps/api
cd apps/api
npm run dev
```

### 4.4 Verify Backend Health

```bash
curl http://localhost:3000/api/v1/health
```

Expected JSON response:
```json
{
  "status": "ok",
  "service": "sentinelx-api",
  "version": "0.1.0",
  "timestamp": "2026-11-06T11:30:00.000Z",
  "database": {
    "status": "connected"
  }
}
```

---

## 5. Detection Service Setup (`services/detection`)

The Detection Service is built with Python 3.11+ and FastAPI.

### 5.1 Create Virtual Environment & Install Dependencies

```bash
cd services/detection

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows (PowerShell):
.venv\Scripts\Activate.ps1
# Linux / macOS:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 5.2 Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Default configuration:
```env
HOST=127.0.0.1
PORT=8000
ENVIRONMENT=development
LOG_LEVEL=INFO
INTERNAL_SERVICE_KEY=dev_internal_secret_key_change_in_production
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

### 5.3 Run in Development Mode

```bash
# Run with Uvicorn
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 5.4 Verify Detection Service Health

```bash
# Check health probe
curl http://localhost:8000/health

# Or open Swagger UI in browser
# http://localhost:8000/docs
```

Expected JSON response:
```json
{
  "status": "ok",
  "service": "sentinelx-detection-service",
  "version": "0.1.0",
  "timestamp": "2026-11-06T11:30:00.000000+00:00"
}
```

---

## 6. Frontend Web Setup (`apps/web`)

The frontend is built with React 18, Vite, TypeScript, and Tailwind CSS.

### 6.1 Install Dependencies

```bash
# Handled automatically by root npm install, or:
cd apps/web
npm install
```

### 6.2 Configure Environment

Create `.env` inside `apps/web/` based on `.env.example`:

```bash
cp apps/web/.env.example apps/web/.env
```

### 6.3 Run Development Server

```bash
# From repository root
npm run dev:web

# Or from apps/web
cd apps/web
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 7. Service Architecture & Port Summary

| Service | Port | Base URL | Health Check URL | Role |
|---|---|---|---|---|
| **Frontend Web** | `5173` | `http://localhost:5173` | N/A (SPA) | SOC Analyst Interface |
| **Backend API** | `3000` | `http://localhost:3000` | `http://localhost:3000/api/v1/health` | Ingestion Gateway & Management API |
| **Detection Service** | `8000` | `http://localhost:8000` | `http://localhost:8000/health` | Threat Detection & Correlation Engine |
| **MongoDB** | `27017` | `mongodb://127.0.0.1:27017` | Docker healthcheck | Event Store & System Database |

---

## 8. Verification & Build Commands

Run the full verification suite across all workspaces from repository root:

```bash
# Typecheck all TypeScript code
npm run typecheck

# Build both Web and API production bundles
npm run build
```

---

## 9. Troubleshooting

### 9.1 Port Conflicts
- **Port 3000 in use**: Set `PORT=3001` in `apps/api/.env` and update `VITE_API_URL` in `apps/web/.env`.
- **Port 8000 in use**: Set `PORT=8001` in `services/detection/.env` and update detection references.
- **Port 27017 in use**: Check if an existing local MongoDB service is already running on the host system (`netstat -ano | findstr 27017`).

### 9.2 Docker Issues
- If Docker daemon is stopped, start Docker Desktop and ensure the Linux engine or Windows container daemon is responding before launching `docker-compose.db.yml`.

### 9.3 Python Interpreter Aliases on Windows
- If typing `python` prompts Microsoft Store on Windows, use `py -3` to invoke the installed Python interpreter directly:
  ```powershell
  py -3 -m venv .venv
  ```
