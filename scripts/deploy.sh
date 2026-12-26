#!/usr/bin/env bash
# ==============================================================================
# SentinelX Turnkey Deployment & Orchestration Script (Bash)
# ==============================================================================
set -euo pipefail

MODE="${1:-docker}"
BUILD="${BUILD:-false}"
SEED="${SEED:-false}"

echo "================================================================================"
echo " SentinelX Deployment Orchestrator — v1.0.0"
echo " Operating Mode: $MODE"
echo "================================================================================"

if [ ! -f ".env" ]; then
    echo "[Deploy] No .env found. Copying .env.example -> .env..."
    cp .env.example .env
    echo "[Deploy Action Required] Created .env from .env.example."
    echo "Please set strong unique secrets (MONGO_INITDB_ROOT_PASSWORD, MONGO_APP_PASSWORD, JWT_ACCESS_SECRET, SETTINGS_ENCRYPTION_KEY, INTERNAL_SERVICE_KEY, ADMIN_INITIAL_PASSWORD) before re-running deploy."
    exit 1
fi

if [ "$MODE" = "docker" ]; then
    if ! docker info &>/dev/null; then
        echo "[Deploy Error] Docker daemon is not running." >&2
        exit 1
    fi

    if [ "$BUILD" = "true" ]; then
        echo "[Deploy] Building container images..."
        docker compose build
    fi

    echo "[Deploy] Launching services..."
    docker compose up -d

    if [ "$SEED" = "true" ]; then
        echo "[Deploy] Seeding database inside API container..."
        sleep 5
        docker compose exec sentinelx-api npm run db:seed
        docker compose exec sentinelx-api npm run db:indexes
    fi

    echo ""
    docker compose ps
    echo "================================================================================"
    echo " SentinelX is running!"
    echo " Web UI:     http://localhost"
    echo " API:        http://localhost:3000/api/v1"
    echo " Detection:  http://localhost:8000"
    echo "================================================================================"

elif [ "$MODE" = "down" ]; then
    echo "[Deploy] Stopping containers..."
    docker compose down

elif [ "$MODE" = "logs" ]; then
    docker compose logs -f

elif [ "$MODE" = "db-only" ]; then
    echo "[Deploy] Starting MongoDB only..."
    docker compose -f docker-compose.db.yml up -d

elif [ "$MODE" = "native" ]; then
    echo "[Deploy] Native mode prerequisites:"
    node --version
    python3 --version || python --version
    echo "Start MongoDB: docker compose -f docker-compose.db.yml up -d"
    echo "Start API:     npm run dev:api"
    echo "Start Web:     npm run dev:web"
fi
