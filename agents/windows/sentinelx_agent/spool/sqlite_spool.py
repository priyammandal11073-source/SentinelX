"""
SentinelX Local SQLite Event Spool Module
Provides persistent, crash-safe, transactional spooling of security events before
transmission to the SentinelX Ingestion Gateway.
Supports collection checkpoints, retry tracking, ordering, and backpressure.
"""

from __future__ import annotations

import json
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Generator, Optional


class SpoolFullError(Exception):
    """Raised when the SQLite event spool has reached its configured storage ceiling."""
    pass


class SQLiteSpool:
    """Persistent FIFO event buffer using SQLite with Write-Ahead Logging (WAL)."""

    def __init__(self, db_path: Path | str, max_events: int = 50000, max_size_mb: int = 100):
        self.db_path = Path(db_path)
        self.max_events = max_events
        self.max_size_mb = max_size_mb
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_database()

    @contextmanager
    def _connection(self) -> Generator[sqlite3.Connection, None, None]:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        try:
            # Enable Write-Ahead Logging for high-throughput concurrency and crash safety
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.execute("PRAGMA synchronous = NORMAL;")
            conn.execute("PRAGMA busy_timeout = 5000;")
            yield conn
        finally:
            conn.close()

    def _init_database(self) -> None:
        """Initializes tables and indexes idempotently."""
        with self._connection() as conn:
            with conn:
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
                conn.execute(
                    "UPDATE events SET status = 'PENDING', in_flight_at = NULL WHERE status = 'IN_FLIGHT'"
                )

    def recover_in_flight(self) -> int:
        """Resets all IN_FLIGHT events back to PENDING. Called on agent startup."""
        with self._connection() as conn:
            with conn:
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

    def enqueue_events(
        self,
        events: list[dict[str, Any]],
        channel: str,
        last_record_id: int,
        last_timestamp: Optional[str] = None,
    ) -> int:
        """
        Atomically persists a batch of newly collected events and updates the channel checkpoint.
        Applies backpressure by raising SpoolFullError if max_events is exceeded.
        """
        if not events:
            if last_record_id > 0:
                with self._connection() as conn:
                    with conn:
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
                            (channel, last_record_id, last_timestamp, now),
                        )
            return 0

        current_depth = self.get_queue_depth()
        if current_depth + len(events) > self.max_events:
            raise SpoolFullError(
                f"Spool queue ceiling reached ({current_depth}/{self.max_events} events). "
                f"Collection paused to apply backpressure until events are transmitted."
            )

        now = time.time()
        inserted_count = 0

        with self._connection() as conn:
            with conn:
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

        with self._connection() as conn:
            with conn:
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
                placeholders = ",".join("?" for _ in ids)

                conn.execute(
                    f"""
                    UPDATE events
                    SET status = 'IN_FLIGHT', in_flight_at = ?
                    WHERE id IN ({placeholders})
                    """,
                    [now, *ids],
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
        Removes acknowledged events from the spool, releasing storage space.
        """
        if not event_uuids:
            return 0

        placeholders = ",".join("?" for _ in event_uuids)
        with self._connection() as conn:
            with conn:
                cur = conn.execute(
                    f"DELETE FROM events WHERE event_uuid IN ({placeholders})",
                    event_uuids,
                )
                return cur.rowcount

    def requeue_batch(self, event_uuids: list[str], error_message: str = "") -> int:
        """
        Resets in-flight events to PENDING and increments their retry counter after a transmission failure.
        """
        if not event_uuids:
            return 0

        placeholders = ",".join("?" for _ in event_uuids)
        with self._connection() as conn:
            with conn:
                cur = conn.execute(
                    f"""
                    UPDATE events
                    SET status = 'PENDING',
                        retry_count = retry_count + 1,
                        last_error = ?,
                        in_flight_at = NULL
                    WHERE event_uuid IN ({placeholders})
                    """,
                    [error_message[:255], *event_uuids],
                )
                return cur.rowcount

    def get_spool_stats(self) -> dict[str, Any]:
        """Returns diagnostic statistics about the spool database."""
        with self._connection() as conn:
            total_events = conn.execute("SELECT COUNT(*) FROM events").fetchone()[0]
            pending_events = conn.execute("SELECT COUNT(*) FROM events WHERE status = 'PENDING'").fetchone()[0]
            in_flight_events = conn.execute("SELECT COUNT(*) FROM events WHERE status = 'IN_FLIGHT'").fetchone()[0]
            checkpoints = {
                row["channel"]: row["last_record_id"]
                for row in conn.execute("SELECT channel, last_record_id FROM checkpoints").fetchall()
            }

        size_bytes = self.db_path.stat().st_size if self.db_path.exists() else 0

        return {
            "total_events": total_events,
            "pending_events": pending_events,
            "in_flight_events": in_flight_events,
            "checkpoints": checkpoints,
            "db_size_bytes": size_bytes,
            "db_size_mb": round(size_bytes / (1024 * 1024), 2),
            "max_events": self.max_events,
        }
