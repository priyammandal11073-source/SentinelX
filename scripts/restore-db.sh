#!/usr/bin/env bash
# ==============================================================================
# SentinelX Database Restore Utility (Bash)
# ==============================================================================
set -euo pipefail

if [ $# -lt 1 ]; then
    echo "Usage: $0 <backup-file.archive.gz> [mongo_password]"
    exit 1
fi

BACKUP_FILE="$1"
MONGO_PASSWORD="${2:-}"
CONTAINER_NAME="${CONTAINER_NAME:-sentinelx-mongodb}"
DB_NAME="${DB_NAME:-sentinelx}"
MONGO_USER="${MONGO_USER:-sentinelx_admin}"

if [ ! -f "$BACKUP_FILE" ]; then
    echo "[Restore Error] Backup file not found: $BACKUP_FILE" >&2
    exit 1
fi

echo "================================================================================"
echo " SentinelX Database Restore"
echo " Source: $BACKUP_FILE"
echo " Target: $DB_NAME"
echo "================================================================================"

if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^${CONTAINER_NAME}$"; then
    echo "[Restore] Restoring into container: $CONTAINER_NAME..."
    AUTH_FLAGS=""
    if [ -n "$MONGO_PASSWORD" ]; then
        AUTH_FLAGS="--username $MONGO_USER --password $MONGO_PASSWORD --authenticationDatabase admin"
    fi

    cat "$BACKUP_FILE" | docker exec -i "$CONTAINER_NAME" mongorestore --nsInclude "$DB_NAME.*" $AUTH_FLAGS --archive --gzip --drop
    echo "[Restore] Container database restore complete."
else
    echo "[Restore] Docker container not active. Attempting host mongorestore..."
    if ! command -v mongorestore &> /dev/null; then
        echo "[Restore Error] mongorestore not found and container $CONTAINER_NAME is not running." >&2
        exit 1
    fi

    AUTH_FLAGS=""
    if [ -n "$MONGO_PASSWORD" ]; then
        AUTH_FLAGS="--username $MONGO_USER --password $MONGO_PASSWORD --authenticationDatabase admin"
    fi

    mongorestore --host 127.0.0.1:27017 --nsInclude "$DB_NAME.*" $AUTH_FLAGS --archive="$BACKUP_FILE" --gzip --drop
    echo "[Restore] Standalone database restore complete."
fi
echo "================================================================================"
