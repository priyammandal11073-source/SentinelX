from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple
from app.engine.evaluator import get_nested_field
from app.core.logging import logger

MAX_WINDOW_EVENTS = 500       # Maximum stored events per individual window key
MAX_TRACKED_WINDOWS = 5000    # Maximum number of concurrent active sliding windows


def parse_event_timestamp(event: Dict[str, Any]) -> datetime:
    """
    Extracts and parses the datetime timestamp from a CES event document.
    Falls back to current UTC datetime.
    """
    ts_val = event.get("@timestamp") or event.get("timestamp")
    if isinstance(ts_val, datetime):
        if ts_val.tzinfo is None:
            return ts_val.replace(tzinfo=timezone.utc)
        return ts_val
    if isinstance(ts_val, str):
        try:
            # Handle ISO format strings (including Z or +00:00)
            cleaned = ts_val.replace("Z", "+00:00")
            dt = datetime.fromisoformat(cleaned)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt
        except Exception:
            pass
    return datetime.now(timezone.utc)


class SlidingWindowManager:
    """
    In-memory stateful sliding window manager for threshold, sequence, and cross-endpoint correlation.
    Maintains time-ordered event queues partitioned by rule and entity group keys with strict bounded capacity.
    """

    def __init__(self):
        # Key: f"{rule_id}::{group_key}" -> List of (datetime, event_dict)
        self._windows: Dict[str, List[Tuple[datetime, Dict[str, Any]]]] = {}

    @staticmethod
    def build_group_key(event: Dict[str, Any], group_by_fields: Optional[List[str]] = None) -> str:
        """
        Builds a composite string key from the specified event fields.
        Defaults to 'user.name' and 'host.hostname'.
        """
        if not group_by_fields:
            group_by_fields = ["user.name", "host.hostname"]

        parts: List[str] = []
        for field in group_by_fields:
            val = get_nested_field(event, field)
            if val is None or val == "":
                # Fallback to source_ip or generic identifier
                if field == "user.name":
                    val = get_nested_field(event, "user.id") or "UNKNOWN_USER"
                elif field == "host.hostname":
                    val = get_nested_field(event, "host.ip") or "UNKNOWN_HOST"
                else:
                    val = "NONE"
            parts.append(str(val).strip().lower())

        return "|".join(parts)

    def record_event(
        self,
        rule_id: str,
        group_key: str,
        event: Dict[str, Any],
        window_seconds: int = 60
    ) -> List[Dict[str, Any]]:
        """
        Records an event into the sliding window for a rule and entity key.
        Prunes events older than window_seconds relative to the event timestamp.
        Enforces MAX_WINDOW_EVENTS bound to prevent memory exhaustion.
        Returns the active list of events currently within the window.
        """
        event_time = parse_event_timestamp(event)
        window_key = f"{rule_id}::{group_key}"

        # Global window capacity ceiling protection
        if len(self._windows) >= MAX_TRACKED_WINDOWS and window_key not in self._windows:
            # Purge the oldest window
            oldest_key = next(iter(self._windows))
            del self._windows[oldest_key]

        if window_key not in self._windows:
            self._windows[window_key] = []

        window = self._windows[window_key]
        window.append((event_time, event))

        # Prune expired events: keep only those within window_seconds of event_time
        cutoff = event_time.timestamp() - window_seconds
        active_window = [item for item in window if item[0].timestamp() >= cutoff]

        # Enforce strict bounded queue size per window
        if len(active_window) > MAX_WINDOW_EVENTS:
            active_window = active_window[-MAX_WINDOW_EVENTS:]

        self._windows[window_key] = active_window
        return [item[1] for item in active_window]

    def check_threshold(
        self,
        rule_id: str,
        group_key: str,
        event: Dict[str, Any],
        threshold_count: int,
        window_seconds: int = 60
    ) -> Tuple[bool, List[Dict[str, Any]]]:
        """
        Adds the event and evaluates if the event count in the window meets or exceeds threshold_count.
        Returns (is_triggered, list_of_evidence_events).
        """
        active_events = self.record_event(rule_id, group_key, event, window_seconds)
        if len(active_events) >= threshold_count:
            return True, active_events
        return False, []

    def check_cross_endpoint_threshold(
        self,
        rule_id: str,
        group_key: str,
        event: Dict[str, Any],
        distinct_endpoint_threshold: int = 2,
        window_seconds: int = 300
    ) -> Tuple[bool, List[Dict[str, Any]]]:
        """
        Cross-endpoint correlation: evaluates whether an action (e.g. user authentication or
        process execution) occurred across at least distinct_endpoint_threshold different hostnames
        within window_seconds.
        """
        active_events = self.record_event(rule_id, group_key, event, window_seconds)
        distinct_hosts: Set[str] = set()
        for ev in active_events:
            host = get_nested_field(ev, "host.hostname")
            if host:
                distinct_hosts.add(str(host).lower())

        if len(distinct_hosts) >= distinct_endpoint_threshold:
            return True, active_events
        return False, []

    def check_login_burst_sequence(
        self,
        event: Dict[str, Any],
        failed_threshold: int = 3,
        window_seconds: int = 120
    ) -> Tuple[bool, List[Dict[str, Any]]]:
        """
        Evaluates sequence: Event 4625 failed logins (>= failed_threshold)
        followed by an Event 4624 successful login for the same user/host within window_seconds.
        """
        event_code = get_nested_field(event, "event.code")
        group_key = self.build_group_key(event, ["user.name", "host.hostname"])
        failed_rule_key = "SEQ_FAILED_LOGONS"

        if event_code == 4625:
            # Record failed logon attempt
            self.record_event(failed_rule_key, group_key, event, window_seconds)
            return False, []

        elif event_code == 4624:
            # Check if there were prior failed logons within window
            window_key = f"{failed_rule_key}::{group_key}"
            window = self._windows.get(window_key, [])
            now_ts = parse_event_timestamp(event).timestamp()
            cutoff = now_ts - window_seconds
            active_failed = [item for item in window if item[0].timestamp() >= cutoff]

            if len(active_failed) >= failed_threshold:
                # Sequence matched: failed burst followed by successful logon
                matched_events = [item[1] for item in active_failed] + [event]
                # Clear failed logons window after firing to avoid immediate re-trigger on subsequent normal 4624s
                self._windows[window_key] = []
                return True, matched_events

        return False, []

    def clear(self) -> None:
        """Clears all sliding windows from memory."""
        self._windows.clear()
