"""
SentinelX Windows Event Log Collector
Implements incremental collection using modern Windows Event Log APIs (win32evtlog.EvtQuery).
Includes permission handling, XPath filtering, EventRecordID reset detection after log clears,
channel validation, and cross-platform isolation.
"""

from __future__ import annotations

import logging
import sys
from typing import Any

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
        """Constructs a sanitized XPath query string to filter by EventRecordID and Event IDs."""
        conditions: list[str] = []

        if included_event_ids:
            safe_ids = [int(eid) for eid in included_event_ids]
            id_clauses = " or ".join(f"EventID={eid}" for eid in safe_ids)
            conditions.append(f"({id_clauses})")

        safe_last_id = int(last_record_id)
        if safe_last_id > 0:
            conditions.append(f"EventRecordID > {safe_last_id}")

        if conditions:
            joined = " and ".join(conditions)
            return f"*[System[{joined}]]"
        return "*"

    def _get_newest_record_id(self, channel: str) -> int | None:
        """Queries the newest EventRecordID currently present in the channel, or None if empty/error."""
        if not _HAS_WIN32EVTLOG:
            return None
        query_handle = None
        try:
            reverse_flag = getattr(win32evtlog, "EvtQueryReverseDirection", 0x200)
            flags = win32evtlog.EvtQueryChannelPath | reverse_flag
            query_handle = win32evtlog.EvtQuery(channel, flags, "*", None)
            handles = win32evtlog.EvtNext(query_handle, 1, 2000, 0)
            if not handles:
                return 0
            handle = handles[0]
            try:
                xml_str = win32evtlog.EvtRender(handle, win32evtlog.EvtRenderEventXml)
                parsed = parse_event_xml(xml_str, default_channel=channel)
                if parsed:
                    return int(parsed.get("source_record_id", 0))
            finally:
                try:
                    win32evtlog.EvtClose(handle)
                except Exception:
                    pass
        except Exception as exc:
            logger.debug("Unable to inspect newest EventRecordID for channel '%s': %s", channel, exc)
        finally:
            if query_handle is not None:
                try:
                    win32evtlog.EvtClose(query_handle)
                except Exception:
                    pass
        return None

    def _query_channel_events(
        self,
        channel: str,
        last_record_id: int,
        max_events: int,
        included_event_ids: list[int] | None,
    ) -> tuple[list[dict[str, Any]], int, bool]:
        """Executes a single EvtQuery/EvtNext pass. Returns (events, highest_record_id, query_ok)."""
        xpath_query = self._build_xpath_query(last_record_id, included_event_ids)
        highest_record_id = int(last_record_id)
        collected_events: list[dict[str, Any]] = []

        try:
            query_flags = win32evtlog.EvtQueryChannelPath
            query_handle = win32evtlog.EvtQuery(channel, query_flags, xpath_query, None)
        except Exception as e:
            err_msg = str(e)
            if "Access is denied" in err_msg or (hasattr(e, "winerror") and e.winerror == 5):
                logger.warning(
                    "Access denied to channel '%s'. Administrative / elevated privileges "
                    "are required to collect events from this channel. Skipping.",
                    channel,
                )
            elif "not found" in err_msg.lower() or (hasattr(e, "winerror") and e.winerror == 15007):
                logger.warning("Windows Event Log channel '%s' not found on this system. Skipping.", channel)
            else:
                logger.error("Failed to query Windows Event Log channel '%s': %s", channel, e)
            return [], highest_record_id, False

        try:
            raw_event_handles = win32evtlog.EvtNext(query_handle, max_events, 2000, 0)
            if not raw_event_handles:
                return [], highest_record_id, True

            for handle in raw_event_handles:
                try:
                    xml_str = win32evtlog.EvtRender(handle, win32evtlog.EvtRenderEventXml)
                    parsed = parse_event_xml(xml_str, default_channel=channel)
                    if parsed:
                        collected_events.append(parsed)
                        rec_id = int(parsed.get("source_record_id", 0))
                        if rec_id > highest_record_id:
                            highest_record_id = rec_id
                except Exception as render_err:
                    logger.debug("Failed to render event handle: %s", render_err)
                finally:
                    try:
                        win32evtlog.EvtClose(handle)
                    except Exception:
                        pass
        except Exception as next_err:
            logger.debug("Error fetching next event batch from '%s': %s", channel, next_err)
        finally:
            try:
                win32evtlog.EvtClose(query_handle)
            except Exception:
                pass

        return collected_events, highest_record_id, True

    def collect_new_events(
        self,
        channel: str,
        last_record_id: int,
        max_events: int = 100,
        included_event_ids: list[int] | None = None,
    ) -> tuple[list[dict[str, Any]], int]:
        """
        Queries the Windows Event Log channel for events recorded after last_record_id.
        Detects EventRecordID resets after Security/System log clears and resets checkpoint to 0.
        """
        if not _HAS_WIN32EVTLOG:
            logger.debug("Skipping native event collection: win32evtlog not available.")
            return [], last_record_id

        events, highest_record_id, query_ok = self._query_channel_events(
            channel=channel,
            last_record_id=last_record_id,
            max_events=max_events,
            included_event_ids=included_event_ids,
        )

        # If no new events were found for a non-zero checkpoint, check if the log was cleared (EventRecordID reset)
        if query_ok and not events and last_record_id > 0:
            newest_id = self._get_newest_record_id(channel)
            if newest_id is not None and newest_id < last_record_id:
                logger.warning(
                    "Detected EventRecordID reset on channel '%s' (newest=%d < checkpoint=%d). "
                    "Resetting checkpoint to 0 and re-querying.",
                    channel,
                    newest_id,
                    last_record_id,
                )
                reset_events, reset_highest, _ = self._query_channel_events(
                    channel=channel,
                    last_record_id=0,
                    max_events=max_events,
                    included_event_ids=included_event_ids,
                )
                return reset_events, reset_highest

        return events, highest_record_id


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
