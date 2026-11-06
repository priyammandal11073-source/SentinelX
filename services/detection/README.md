# SentinelX Detection Service

FastAPI-based threat detection and correlation service for SentinelX.

## Overview

The Detection Service evaluates normalized security events against Sigma-compatible detection rules, threshold policies, correlation rules, and anomaly baselines.

## Scaffolding Architecture

- **Framework**: FastAPI with Python 3.11+
- **Configuration**: Pydantic Settings (`app/core/config.py`)
- **Logging**: Structured logger (`app/core/logging.py`)
- **Endpoints**:
  - `GET /health` — Service health and readiness probe
  - `GET /` — Service identity and root metadata
  - `GET /docs` — Interactive OpenAPI / Swagger UI

## Local Development

### 1. Create and Activate Virtual Environment

```bash
cd services/detection
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1

# Linux / macOS
source .venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure Environment

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

### 4. Start the Service

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
