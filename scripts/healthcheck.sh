#!/usr/bin/env bash
# ==============================================================================
# SentinelX Platform Health Inspection Script (Bash)
# ==============================================================================
set -u

API_URL="${API_URL:-http://localhost:3000}"
DETECTION_URL="${DETECTION_URL:-http://localhost:8000}"
WEB_URL="${WEB_URL:-http://localhost}"
DEV_WEB_URL="${DEV_WEB_URL:-http://localhost:5173}"

echo "================================================================================"
echo " SentinelX Platform Health & Diagnostics"
echo " Timestamp: $(date +"%Y-%m-%d %H:%M:%S")"
echo "================================================================================"

ALL_HEALTHY=0

# 1. API Health Check
echo -n "[1/4] Inspecting SentinelX Core API ($API_URL)... "
if API_RESP=$(curl -s -f --max-time 3 "$API_URL/api/v1/health" 2>/dev/null); then
    echo "[ONLINE - HEALTHY]"
    echo "      Response: $API_RESP"
else
    echo "[OFFLINE / UNHEALTHY]"
    ALL_HEALTHY=1
fi

# 2. Detection Service Health Check
echo -n "[2/4] Inspecting Detection Service ($DETECTION_URL)... "
if DET_RESP=$(curl -s -f --max-time 3 "$DETECTION_URL/health" 2>/dev/null); then
    echo "[ONLINE - HEALTHY]"
    echo "      Response: $DET_RESP"
else
    echo "[OFFLINE / UNHEALTHY]"
    ALL_HEALTHY=1
fi

# 3. Web Service
echo -n "[3/4] Inspecting Web Presentation Gateway... "
if curl -s -f --max-time 2 "$WEB_URL/healthz" &>/dev/null; then
    echo "[ONLINE - NGINX PRODUCTION ($WEB_URL)]"
elif curl -s -f --max-time 2 "$DEV_WEB_URL" &>/dev/null; then
    echo "[ONLINE - VITE DEVELOPMENT ($DEV_WEB_URL)]"
else
    echo "[OFFLINE]"
    ALL_HEALTHY=1
fi

# 4. Docker Containers
echo "[4/4] Checking Docker Container Inventory..."
if command -v docker &>/dev/null && docker info &>/dev/null; then
    docker compose ps || true
else
    echo "      Docker daemon not reachable (local native execution active)."
fi

echo "================================================================================"
if [ $ALL_HEALTHY -eq 0 ]; then
    echo " Overall Status: HEALTHY"
    echo "================================================================================"
    exit 0
else
    echo " Overall Status: DEGRADED (Inspect offline services above)"
    echo "================================================================================"
    exit 1
fi
