"""
SentinelX Local SQLite Event Spool Module
Provides persistent, crash-safe, transactional spooling of security events before
transmission to the SentinelX Ingestion Gateway.
Supports collection checkpoints, retry tracking, space reclamation, ordering, and backpressure.
"""

from __future__ import annotations

import json
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Generator, Iterable, Optional, TypeVar
from urllib.parse import quote

from ..security.credentials import restrict_path_permissions

T = TypeVar("T")
_SQL_CHUNK_SIZE = 500


def _chunks(items: list[T], size: int = _SQL_CHUNK_SIZE) -> Iterable[list[T]]:
    for i in range(0, len(items), size):
        yield items[i : i + size]


class SpoolFullError(Exception):
    """Raised when the SQLite event spool has reached its configured storage ceiling."""
    pass


class SQLiteSpool:
    """Persistent FIFO event buffer using SQLite with Write-Ahead Logging (WAL) and incremental vacuum."""

    def __init__(
        self,
        db_path: Path | str,
        max_events: int = 50000,
        max_size_mb: int = 100,
        read_only: bool = False,
        max_retries: int = 10,
        dead_letter_ttl_sec: int = 7 * 86400,
        max_dead_letter_events: int = 5000,
    ):
        self.db_path = Path(db_path)
        self.max_events = max_events
        self.max_size_mb = max_size_mb
        self.read_only = read_only
        self.max_retries = max(1, int(max_retries))
        self.dead_letter_ttl_sec = max(60, int(dead_letter_ttl_sec))
        self.max_dead_letter_events = max(1, int(max_dead_letter_events))
        if not self.read_only:
            self.db_path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            restrict_path_permissions(self.db_path.parent, is_dir=True)
            self._init_database()

    @contextmanager
    def _connection(self, write_transaction: bool = False) -> Generator[sqlite3.Connection, None, None]:
        if self.read_only:
            if write_transaction:
                raise RuntimeError("Cannot execute write transaction on a read-only SQLiteSpool.")
            encoded_path = quote(self.db_path.resolve().as_posix(), safe="/:")
            uri = f"file:{encoded_path}?mode=ro"
            try:
                conn = sqlite3.connect(uri, uri=True, timeout=5.0)
                conn.row_factory = sqlite3.Row
                # Verify read access (handles missing -shm on WAL DB in read-only directory)
                conn.execute("PRAGMA busy_timeout = 5000;")
                conn.execute("SELECT 1").fetchone()
            except sqlite3.OperationalError:
                immutable_uri = f"file:{encoded_path}?mode=ro&immutable=1"
                conn = sqlite3.connect(immutable_uri, uri=True, timeout=5.0)
                conn.row_factory = sqlite3.Row
                conn.execute("PRAGMA busy_timeout = 5000;")
            try:
                yield conn
            finally:
                conn.close()
            return

        conn = sqlite3.connect(str(self.db_path), timeout=10.0, isolation_level=None)
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA synchronous = NORMAL;")
            conn.execute("PRAGMA busy_timeout = 5000;")
            if write_transaction:
                conn.execute("BEGIN IMMEDIATE")
                try:
                    yield conn
                    conn.execute("COMMIT")
                except Exception:
                    conn.execute("ROLLBACK")
                    raise
            else:
                yield conn
        finally:
            conn.close()

    def _init_database(self) -> None:
        """Initializes WAL, incremental auto-vacuum, tables, and indexes idempotently."""
        with self._connection(write_transaction=False) as conn:
            # Enable incremental auto-vacuum BEFORE creating tables (or migrate existing DB once)
            current_av = conn.execute("PRAGMA auto_vacuum;").fetchone()[0]
            if current_av != 2:  # 2 == INCREMENTAL
                conn.execute("PRAGMA auto_vacuum = INCREMENTAL;")
                existing_tables = conn.execute(
                    "SELECT COUNT(*) FROM sqlite_master WHERE type='table'"
                ).fetchone()[0]
                if existing_tables > 0:
                    conn.execute("VACUUM;")

            conn.execute("PRAGMA journal_mode = WAL;")
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    event_uuid TEXT UNIQUE NOT NULL,
                    source_record_id INTEGER NOT NULL,
                    channel TEXT NOT NULL,
                    event_id INTEGER NOT NULL,
                    event_timestamp TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'PENDING',
                    retry_count INTEGER NOT NULL DEFAULT 0,
                    last_error TEXT,
                    in_flight_at REAL,
                    created_at REAL NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_events_status_id ON events (status, id);
                CREATE INDEX IF NOT EXISTS idx_events_uuid ON events (event_uuid);
                CREATE INDEX IF NOT EXISTS idx_events_channel_record ON events (channel, source_record_id);

                CREATE TABLE IF NOT EXISTS checkpoints (
                    channel TEXT PRIMARY KEY,
                    last_record_id INTEGER NOT NULL,
                    last_timestamp TEXT,
                    updated_at REAL NOT NULL
                );
                """
            )
        restrict_path_permissions(self.db_path, is_dir=False)

    def _reclaim_space(self, full: bool = False) -> None:
        """Reclaims freed SQLite pages and truncates WAL so max_size_mb never permanently bricks the spool."""
        if self.read_only or not self.db_path.exists():
            return
        with self._connection(write_transaction=False) as conn:
            if full:
                conn.execute("PRAGMA incremental_vacuum;")
            else:
                conn.execute("PRAGMA incremental_vacuum(64);")
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
            if full:
                freelist = conn.execute("PRAGMA freelist_count;").fetchone()[0]
                if freelist > 0:
                    conn.execute("VACUUM;")
                    conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")

    def _get_active_size_bytes(self) -> int:
        """Returns actual active database data size in bytes: (page_count - freelist_count) * page_size."""
        if not self.db_path.exists():
            return 0
        with self._connection(write_transaction=False) as conn:
            page_count = int(conn.execute("PRAGMA page_count;").fetchone()[0])
            freelist_count = int(conn.execute("PRAGMA freelist_count;").fetchone()[0])
            page_size = int(conn.execute("PRAGMA page_size;").fetchone()[0])
            return max(0, page_count - freelist_count) * page_size

    def prune_dead_letters(self) -> int:
        """Deletes expired dead-letter rows beyond TTL and trims oldest rows above max_dead_letter_events."""
        if self.read_only:
            return 0
        cutoff = time.time() - self.dead_letter_ttl_sec
        deleted = 0
        with self._connection(write_transaction=True) as conn:
            cur = conn.execute(
                "DELETE FROM events WHERE status = 'DEAD_LETTER' AND created_at < ?",
                (cutoff,),
            )
            deleted += cur.rowcount

            count_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM events WHERE status = 'DEAD_LETTER'"
            ).fetchone()
            dl_count = int(count_row["cnt"]) if count_row else 0
            excess = dl_count - self.max_dead_letter_events
            if excess > 0:
                cur2 = conn.execute(
                    """
                    DELETE FROM events WHERE id IN (
                        SELECT id FROM events WHERE status = 'DEAD_LETTER'
                        ORDER BY id ASC LIMIT ?
                    )
                    """,
                    (excess,),
                )
                deleted += cur2.rowcount
        return deleted

    def recover_in_flight(self) -> int:
        """Resets all IN_FLIGHT events back to PENDING. Called only on agent runtime startup."""
        with self._connection(write_transaction=True) as conn:
            cur = conn.execute(
                "UPDATE events SET status = 'PENDING', in_flight_at = NULL WHERE status = 'IN_FLIGHT'"
            )
            return cur.rowcount

    def get_queue_depth(self) -> int:
        """Returns the number of unacknowledged events currently buffered in the spool."""
        with self._connection() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM events WHERE status IN ('PENDING', 'IN_FLIGHT')"
            ).fetchone()
            return int(row["cnt"]) if row else 0

    def get_checkpoint(self, channel: str) -> int:
        """Returns the last ingested record ID for the specified channel, or 0 if none."""
        with self._connection() as conn:
            row = conn.execute(
                "SELECT last_record_id FROM checkpoints WHERE channel = ?",
                (channel,),
            ).fetchone()
            return int(row["last_record_id"]) if row else 0

    def set_checkpoint(self, channel: str, last_record_id: int, last_timestamp: Optional[str] = None) -> None:
        """Explicitly persists or resets a channel's EventRecordID checkpoint."""
        with self._connection(write_transaction=True) as conn:
            now = time.time()
            conn.execute(
                """
                INSERT INTO checkpoints (channel, last_record_id, last_timestamp, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(channel) DO UPDATE SET
                    last_record_id = excluded.last_record_id,
                    last_timestamp = COALESCE(excluded.last_timestamp, checkpoints.last_timestamp),
                    updated_at = excluded.updated_at
                """,
                (channel, int(last_record_id), last_timestamp, now),
            )

    def enqueue_events(
        self,
        events: list[dict[str, Any]],
        channel: str,
        last_record_id: int,
        last_timestamp: Optional[str] = None,
    ) -> int:
        """
        Atomically persists a batch of newly collected events and updates the channel checkpoint.
        Applies backpressure by raising SpoolFullError if max_events or max_size_mb is exceeded.
        Reclaims freed pages and prunes dead letters before rejecting on disk size ceiling.
        """
        if not events:
            if last_record_id >= 0:
                self.set_checkpoint(channel, last_record_id, last_timestamp)
            return 0

        # Enforce configured spool size ceiling (checking active & physical size; reclaim before rejecting)
        if self.max_size_mb > 0 and self.db_path.exists():
            max_bytes = self.max_size_mb * 1024 * 1024
            physical_bytes = self.db_path.stat().st_size
            active_bytes = self._get_active_size_bytes()
            if physical_bytes >= max_bytes or active_bytes >= max_bytes:
                self.prune_dead_letters()
                self._reclaim_space(full=True)
                physical_bytes = self.db_path.stat().st_size
                active_bytes = self._get_active_size_bytes()
                if active_bytes >= max_bytes or physical_bytes >= max_bytes:
                    reported_bytes = max(active_bytes, physical_bytes)
                    raise SpoolFullError(
                        f"Spool disk size ceiling reached ({reported_bytes / (1024 * 1024):.1f}/{self.max_size_mb} MB). "
                        "Collection paused to apply backpressure until events are transmitted."
                    )

        now = time.time()
        inserted_count = 0

        with self._connection(write_transaction=True) as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM events WHERE status IN ('PENDING', 'IN_FLIGHT')"
            ).fetchone()
            current_depth = int(row["cnt"]) if row else 0
            if current_depth + len(events) > self.max_events:
                raise SpoolFullError(
                    f"Spool queue ceiling reached ({current_depth}/{self.max_events} events). "
                    "Collection paused to apply backpressure until events are transmitted."
                )

            for item in events:
                uuid_str = item["event_uuid"]
                record_id = int(item["source_record_id"])
                ev_id = int(item.get("event_id", 0))
                ts_str = str(item.get("timestamp", ""))
                payload_str = json.dumps(item, ensure_ascii=False)

                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO events
                    (event_uuid, source_record_id, channel, event_id, event_timestamp, payload_json, status, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?)
                    """,
                    (uuid_str, record_id, channel, ev_id, ts_str, payload_str, now),
                )
                if cur.rowcount > 0:
                    inserted_count += 1

            conn.execute(
                """
                INSERT INTO checkpoints (channel, last_record_id, last_timestamp, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(channel) DO UPDATE SET
                    last_record_id = excluded.last_record_id,
                    last_timestamp = COALESCE(excluded.last_timestamp, checkpoints.last_timestamp),
                    updated_at = excluded.updated_at
                """,
                (channel, last_record_id, last_timestamp, now),
            )

        return inserted_count

    def fetch_pending_batch(self, limit: int = 50, in_flight_timeout_sec: float = 60.0) -> list[dict[str, Any]]:
        """
        Retrieves up to `limit` pending events (or timed-out in-flight events) in FIFO order
        and marks them as IN_FLIGHT.
        """
        now = time.time()
        timeout_threshold = now - in_flight_timeout_sec

        with self._connection(write_transaction=True) as conn:
            rows = conn.execute(
                """
                SELECT id, event_uuid, payload_json
                FROM events
                WHERE status = 'PENDING'
                   OR (status = 'IN_FLIGHT' AND (in_flight_at IS NULL OR in_flight_at < ?))
                ORDER BY id ASC
                LIMIT ?
                """,
                (timeout_threshold, limit),
            ).fetchall()

            if not rows:
                return []

            ids = [row["id"] for row in rows]
            for id_chunk in _chunks(ids):
                placeholders = ",".join("?" for _ in id_chunk)
                conn.execute(
                    f"""
                    UPDATE events
                    SET status = 'IN_FLIGHT', in_flight_at = ?
                    WHERE id IN ({placeholders})
                    """,
                    [now, *id_chunk],
                )

            result: list[dict[str, Any]] = []
            for row in rows:
                try:
                    parsed = json.loads(row["payload_json"])
                    result.append(parsed)
                except json.JSONDecodeError:
                    conn.execute("DELETE FROM events WHERE id = ?", (row["id"],))

            return result

    def acknowledge_batch(self, event_uuids: list[str]) -> int:
        """
        Removes acknowledged events from the spool and reclaims disk space incrementally.
        """
        if not event_uuids:
            return 0

        deleted = 0
        with self._connection(write_transaction=True) as conn:
            for chunk in _chunks(event_uuids):
                placeholders = ",".join("?" for _ in chunk)
                cur = conn.execute(
                    f"DELETE FROM events WHERE event_uuid IN ({placeholders})",
                    chunk,
                )
                deleted += cur.rowcount

        if deleted > 0:
            self._reclaim_space(full=False)

        return deleted

    def requeue_batch(
        self,
        event_uuids: list[str],
        error_message: str = "",
        count_retry: bool = True,
    ) -> int:
        """
        Resets in-flight events to PENDING after a transmission failure.
        When count_retry=True (poison-pill / client rejection), increments retry_count and transitions
        to DEAD_LETTER after max_retries.
        When count_retry=False (transient outages, network/5xx/429/401/403), returns events to PENDING
        without burning retry_count so extended outages never dead-letter valid telemetry.
        """
        if not event_uuids:
            return 0

        err_trimmed = error_message[:255]
        updated = 0
        with self._connection(write_transaction=True) as conn:
            for chunk in _chunks(event_uuids):
                placeholders = ",".join("?" for _ in chunk)
                if count_retry:
                    cur = conn.execute(
                        f"""
                        UPDATE events
                        SET status = CASE WHEN retry_count + 1 >= ? THEN 'DEAD_LETTER' ELSE 'PENDING' END,
                            retry_count = retry_count + 1,
                            last_error = ?,
                            in_flight_at = NULL
                        WHERE event_uuid IN ({placeholders})
                        """,
                        [self.max_retries, err_trimmed, *chunk],
                    )
                else:
                    cur = conn.execute(
                        f"""
                        UPDATE events
                        SET status = 'PENDING',
                            last_error = ?,
                            in_flight_at = NULL
                        WHERE event_uuid IN ({placeholders})
                        """,
                        [err_trimmed, *chunk],
                    )
                updated += cur.rowcount
        return updated

    def dead_letter_batch(self, event_uuids: list[str], error_message: str = "") -> int:
        """Marks permanently rejected events as DEAD_LETTER instead of silently dropping them."""
        if not event_uuids:
            return 0

        err_trimmed = error_message[:255]
        updated = 0
        with self._connection(write_transaction=True) as conn:
            for chunk in _chunks(event_uuids):
                placeholders = ",".join("?" for _ in chunk)
                cur = conn.execute(
                    f"""
                    UPDATE events
                    SET status = 'DEAD_LETTER',
                        retry_count = retry_count + 1,
                        last_error = ?,
                        in_flight_at = NULL
                    WHERE event_uuid IN ({placeholders})
                    """,
                    [err_trimmed, *chunk],
                )
                updated += cur.rowcount

        self.prune_dead_letters()
        return updated

    def get_spool_stats(self) -> dict[str, Any]:
        """Returns diagnostic statistics about the spool database."""
        if self.read_only and not self.db_path.exists():
            return {
                "total_events": 0,
                "pending_events": 0,
                "in_flight_events": 0,
                "dead_letter_events": 0,
                "checkpoints": {},
                "db_size_bytes": 0,
                "db_size_mb": 0.0,
                "max_events": self.max_events,
            }

        with self._connection() as conn:
            total_events = conn.execute("SELECT COUNT(*) FROM events").fetchone()[0]
            pending_events = conn.execute("SELECT COUNT(*) FROM events WHERE status = 'PENDING'").fetchone()[0]
            in_flight_events = conn.execute("SELECT COUNT(*) FROM events WHERE status = 'IN_FLIGHT'").fetchone()[0]
            dead_letter_events = conn.execute("SELECT COUNT(*) FROM events WHERE status = 'DEAD_LETTER'").fetchone()[0]
            checkpoints = {
                row["channel"]: row["last_record_id"]
                for row in conn.execute("SELECT channel, last_record_id FROM checkpoints").fetchall()
            }

        size_bytes = self.db_path.stat().st_size if self.db_path.exists() else 0

        return {
            "total_events": total_events,
            "pending_events": pending_events,
            "in_flight_events": in_flight_events,
            "dead_letter_events": dead_letter_events,
            "checkpoints": checkpoints,
            "db_size_bytes": size_bytes,
            "db_size_mb": round(size_bytes / (1024 * 1024), 2),
            "max_events": self.max_events,
        }
