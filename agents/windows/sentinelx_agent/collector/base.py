"""
SentinelX Base Event Collector
Abstract interface for Windows Event Log data collection.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class BaseEventCollector(ABC):
    """Abstract collector interface for telemetry channels."""

    @abstractmethod
    def collect_new_events(
        self,
        channel: str,
        last_record_id: int,
        max_events: int = 100,
        included_event_ids: list[int] | None = None,
    ) -> tuple[list[dict[str, Any]], int]:
        """
        Collects new events from the specified channel starting after last_record_id.
        Returns a tuple of (collected_event_dicts, new_highest_record_id).
        """
        pass

