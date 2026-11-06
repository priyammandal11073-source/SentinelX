"""
SentinelX Windows Event Log Collector
Implements incremental collection using modern Windows Event Log APIs (win32evtlog.EvtQuery).
Includes permission handling, XPath filtering, channel validation, and cross-platform isolation.
"""

from __future__ import annotations

import logging
import sys
from typing import Any, Optional

from .base import BaseEventCollector
from .parsers import parse_event_xml

logger = logging.getLogger("sentinelx.collector")

# Check if native Windows pywin32 event log API is available
_HAS_WIN32EVTLOG = False
if sys.platform == "win32":
    try:
        import win32evtlog  # type: ignore
        _HAS_WIN32EVTLOG = True
    except ImportError:
        _HAS_WIN32EVTLOG = False


class WindowsEventLogCollector(BaseEventCollector):
    """Native Windows Event Log collector using pywin32 EvtQuery and EvtNext."""

    def __init__(self) -> None:
        if not _HAS_WIN32EVTLOG:
            logger.warning("Native Windows Event Log API (win32evtlog) is not available on this platform.")

    def _build_xpath_query(
        self,
        last_record_id: int,
        included_event_ids: list[int] | None = None,
    ) -> str:
        """Constructs an XPath query string to filter by EventRecordID and Event IDs."""
        conditions: list[str] = []

        if included_event_ids:
            id_clauses = " or ".join(f"EventID={eid}" for eid in included_event_ids)
            conditions.append(f"({id_clauses})")

        if last_record_id > 0:
            conditions.append(f"EventRecordID > {last_record_id}")

        if conditions:
            joined = " and ".join(conditions)
            return f"*[System[{joined}]]"
        return "*"

    def collect_new_events(
        self,
        channel: str,
        last_record_id: int,
        max_events: int = 100,
        included_event_ids: list[int] | None = None,
    ) -> tuple[list[dict[str, Any]], int]:
        """
        Queries the Windows Event Log channel for events recorded after last_record_id.
        Gracefully handles permission errors (e.g. non-admin access to Security channel).
        """
        if not _HAS_WIN32EVTLOG:
            logger.debug("Skipping native event collection: win32evtlog not available.")
            return [], last_record_id

        xpath_query = self._build_xpath_query(last_record_id, included_event_ids)
        highest_record_id = last_record_id
        collected_events: list[dict[str, Any]] = []

        try:
            # win32evtlog.EvtQuery(ChannelPath, Flags, Query, Session)
            # EvtQueryChannelPath = 1
            query_flags = win32evtlog.EvtQueryChannelPath
            query_handle = win32evtlog.EvtQuery(channel, query_flags, xpath_query, None)
        except Exception as e:
            err_msg = str(e)
            if "Access is denied" in err_msg or (hasattr(e, "winerror") and e.winerror == 5):
                logger.warning(
                    f"Access denied to channel '{channel}'. Administrative / elevated privileges "
                    f"are required to collect events from this channel. Skipping."
                )
            elif "not found" in err_msg.lower() or (hasattr(e, "winerror") and e.winerror == 15007):
                logger.warning(f"Windows Event Log channel '{channel}' not found on this system. Skipping.")
            else:
                logger.error(f"Failed to query Windows Event Log channel '{channel}': {e}")
            return [], last_record_id

        try:
            # Fetch up to max_events
            raw_event_handles = win32evtlog.EvtNext(query_handle, max_events, 2000, 0)
            if not raw_event_handles:
                return [], last_record_id

            for handle in raw_event_handles:
                try:
                    xml_str = win32evtlog.EvtRender(handle, win32evtlog.EvtRenderEventXml)
                    parsed = parse_event_xml(xml_str, default_channel=channel)
                    if parsed:
                        collected_events.append(parsed)
                        rec_id = parsed.get("source_record_id", 0)
                        if rec_id > highest_record_id:
                            highest_record_id = rec_id
                except Exception as render_err:
                    logger.debug(f"Failed to render event handle: {render_err}")
        except Exception as next_err:
            logger.debug(f"Error fetching next event batch from '{channel}': {next_err}")

        return collected_events, highest_record_id


class MockEventCollector(BaseEventCollector):
    """Configurable mock collector for unit and integration testing across all operating systems."""

    def __init__(self, initial_events: list[dict[str, Any]] | None = None) -> None:
        self.queued_events: list[dict[str, Any]] = initial_events or []

    def add_events(self, events: list[dict[str, Any]]) -> None:
        self.queued_events.extend(events)

    def collect_new_events(
        self,
        channel: str,
        last_record_id: int,
        max_events: int = 100,
        included_event_ids: list[int] | None = None,
    ) -> tuple[list[dict[str, Any]], int]:
        matching: list[dict[str, Any]] = []
        highest_id = last_record_id

        # Filter events for channel and record_id > last_record_id
        for ev in self.queued_events:
            if ev.get("channel") != channel:
                continue
            rec_id = int(ev.get("source_record_id", 0))
            if rec_id <= last_record_id:
                continue
            eid = int(ev.get("event_id", 0))
            if included_event_ids and eid not in included_event_ids:
                continue

            matching.append(ev)
            if rec_id > highest_id:
                highest_id = rec_id

            if len(matching) >= max_events:
                break

        return matching, highest_id

