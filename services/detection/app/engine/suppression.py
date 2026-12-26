import hashlib
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, Optional
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.engine.evaluator import get_nested_field
from app.core.logging import logger


def generate_fingerprint(rule_id: str, entity_key: str) -> str:
    """
    Computes a deterministic SHA-256 fingerprint from rule_id and entity identifier.
    Guarantees deduplication across distributed or concurrent event streams.
    """
    normalized = f"{rule_id.strip()}::{entity_key.strip().lower()}"
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def extract_entity_key(event: Dict[str, Any], group_by_fields: Optional[list[str]] = None) -> str:
    """
    Extracts entity key from an event (user, hostname, source_ip).
    """
    if group_by_fields:
        parts = []
        for field in group_by_fields:
            val = get_nested_field(event, field)
            if val is not None:
                parts.append(str(val))
        if parts:
            return "|".join(parts)

    user = get_nested_field(event, "user.name") or get_nested_field(event, "user.id")
    host = get_nested_field(event, "host.hostname") or get_nested_field(event, "host.ip")
    source_ip = get_nested_field(event, "network.source_ip") or get_nested_field(event, "source_ip")

    components = []
    if host:
        components.append(f"host:{host}")
    if user:
        components.append(f"user:{user}")
    if source_ip and source_ip != "127.0.0.1" and source_ip != "::1":
        components.append(f"ip:{source_ip}")

    if not components:
        components.append("entity:global")

    return "|".join(components)


class SuppressionManager:
    """
    Manages deterministic alert deduplication and suppression windows.
    Maintains an in-memory TTL cache and provides database-backed verification.
    """

    MAX_CACHE_SIZE = 50_000
    PRUNE_INTERVAL_SEC = 10.0

    def __init__(self):
        # Maps fingerprint -> expiration epoch float
        self._memory_cache: Dict[str, float] = {}
        self._last_prune_ts: float = 0.0

    def _prune_expired(self, now: float) -> None:
        expired = [fp for fp, exp in self._memory_cache.items() if exp <= now]
        for fp in expired:
            del self._memory_cache[fp]
        while len(self._memory_cache) >= self.MAX_CACHE_SIZE:
            oldest = next(iter(self._memory_cache))
            del self._memory_cache[oldest]
        self._last_prune_ts = now

    def is_suppressed_memory(self, fingerprint: str) -> bool:
        """
        Fast in-memory check to see if an alert with this fingerprint is currently suppressed.
        """
        now = datetime.now(timezone.utc).timestamp()
        expire_time = self._memory_cache.get(fingerprint)
        if expire_time is not None:
            if expire_time > now:
                return True
            else:
                # Expired
                del self._memory_cache[fingerprint]
        return False

    def record_suppression(self, fingerprint: str, suppression_window_sec: int) -> None:
        """
        Caches a fingerprint suppression until now + suppression_window_sec.
        """
        if suppression_window_sec <= 0:
            return
        now = datetime.now(timezone.utc).timestamp()
        near_capacity = len(self._memory_cache) >= int(self.MAX_CACHE_SIZE * 0.9)
        if near_capacity or (
            len(self._memory_cache) >= 1000 and (now - self._last_prune_ts) >= self.PRUNE_INTERVAL_SEC
        ):
            self._prune_expired(now)
        expire_time = now + suppression_window_sec
        self._memory_cache[fingerprint] = expire_time

    async def is_suppressed(
        self,
        fingerprint: str,
        suppression_window_sec: int,
        db: Optional[AsyncIOMotorDatabase] = None
    ) -> bool:
        """
        Checks suppression in memory first; if not suppressed in memory and db is available,
        queries the alerts collection for recent alerts with matching fingerprint.
        """
        if suppression_window_sec <= 0:
            return False

        if self.is_suppressed_memory(fingerprint):
            return True

        if db is not None:
            try:
                cutoff = datetime.now(timezone.utc) - timedelta(seconds=suppression_window_sec)
                recent_alert = await db["alerts"].find_one(
                    {
                        "suppression_fingerprint": fingerprint,
                        "created_at": {"$gte": cutoff}
                    },
                    {"_id": 1}
                )
                if recent_alert:
                    # Update local cache
                    self.record_suppression(fingerprint, suppression_window_sec)
                    return True
            except Exception as e:
                logger.warning("Database suppression check error: %s", str(e))

        return False

    def clear(self) -> None:
        """Clears in-memory suppression cache."""
        self._memory_cache.clear()

