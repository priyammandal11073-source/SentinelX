#!/usr/bin/env bash
# ==============================================================================
# SentinelX Database Backup Utility (Bash)
# ==============================================================================
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-backups}"
CONTAINER_NAME="${CONTAINER_NAME:-sentinelx-mongodb}"
DB_NAME="${DB_NAME:-sentinelx}"
MONGO_USER="${MONGO_USER:-sentinelx_admin}"
MONGO_PASSWORD="${MONGO_PASSWORD:-}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
mkdir -p "$BACKUP_DIR"

echo "================================================================================"
echo " SentinelX Database Backup ($TIMESTAMP)"
echo "================================================================================"

if docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^${CONTAINER_NAME}$"; then
    echo "[Backup] Found running Docker container: $CONTAINER_NAME"
    ARCHIVE_FILE="${BACKUP_DIR}/backup_${TIMESTAMP}.archive.gz"
    
    AUTH_FLAGS=""
    if [ -n "$MONGO_PASSWORD" ]; then
        AUTH_FLAGS="--username $MONGO_USER --password $MONGO_PASSWORD --authenticationDatabase admin"
    fi

    echo "[Backup] Dumping to archive: $ARCHIVE_FILE..."
    docker exec -i "$CONTAINER_NAME" mongodump --db "$DB_NAME" $AUTH_FLAGS --archive --gzip > "$ARCHIVE_FILE"
    
    SIZE=$(du -h "$ARCHIVE_FILE" | cut -f1)
    echo "[Backup] Success: $ARCHIVE_FILE ($SIZE)"
else
    echo "[Backup] Docker container not active. Attempting host mongodump..."
    if ! command -v mongodump &> /dev/null; then
        echo "[Backup Error] mongodump not found and container $CONTAINER_NAME is not running." >&2
        exit 1
    fi

    TARGET_DIR="${BACKUP_DIR}/backup_${TIMESTAMP}"
    AUTH_FLAGS=""
    if [ -n "$MONGO_PASSWORD" ]; then
        AUTH_FLAGS="--username $MONGO_USER --password $MONGO_PASSWORD --authenticationDatabase admin"
    fi

    mongodump --host 127.0.0.1:27017 --db "$DB_NAME" $AUTH_FLAGS --out "$TARGET_DIR"
    echo "[Backup] Success: $TARGET_DIR"
fi
echo "================================================================================"
