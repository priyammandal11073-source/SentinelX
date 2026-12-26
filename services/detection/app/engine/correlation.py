from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple
from app.engine.evaluator import get_nested_field

MAX_WINDOW_EVENTS = 500       # Maximum stored events per individual window key
MAX_TRACKED_WINDOWS = 5000    # Maximum number of concurrent active sliding windows
MAX_FUTURE_SKEW_SEC = 60      # Maximum allowed future timestamp skew before clamping


def parse_event_timestamp(event: Dict[str, Any]) -> datetime:
    """
    Extracts and parses the datetime timestamp from a CES event document.
    Clamps future-skewed timestamps to now + MAX_FUTURE_SKEW_SEC.
    Falls back to current UTC datetime.
    """
    now_utc = datetime.now(timezone.utc)
    max_future = now_utc + timedelta(seconds=MAX_FUTURE_SKEW_SEC)
    ts_val = event.get("@timestamp") or event.get("timestamp")
    dt: Optional[datetime] = None

    if isinstance(ts_val, datetime):
        dt = ts_val.replace(tzinfo=timezone.utc) if ts_val.tzinfo is None else ts_val.astimezone(timezone.utc)
    elif isinstance(ts_val, str):
        try:
            cleaned = ts_val.replace("Z", "+00:00")
            parsed = datetime.fromisoformat(cleaned)
            dt = parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed.astimezone(timezone.utc)
        except Exception:
            dt = None

    if dt is None:
        return now_utc
    if dt > max_future:
        return max_future
    return dt


class SlidingWindowManager:
    """
    In-memory stateful sliding window manager for threshold, sequence, and cross-endpoint correlation.
    Maintains time-ordered event queues partitioned by rule and entity group keys with strict bounded capacity.
    """

    def __init__(self):
        # Key: f"{rule_id}::{group_key}" -> List of (datetime, event_dict)
        self._windows: Dict[str, List[Tuple[datetime, Dict[str, Any]]]] = {}
        # Tracks configured window_seconds per window key for expired-window pruning
        self._window_ttls: Dict[str, int] = {}

    def _ensure_capacity(self, target_key: str, now_ts: float) -> None:
        """
        Prunes expired/empty windows first before resorting to FIFO eviction when at capacity.
        """
        if len(self._windows) < MAX_TRACKED_WINDOWS or target_key in self._windows:
            return

        expired_keys: List[str] = []
        for key, items in self._windows.items():
            if not items:
                expired_keys.append(key)
                continue
            ttl = self._window_ttls.get(key, 300)
            newest_ts = max(item[0].timestamp() for item in items)
            if newest_ts < (now_ts - ttl):
                expired_keys.append(key)

        for key in expired_keys:
            self._windows.pop(key, None)
            self._window_ttls.pop(key, None)

        if len(self._windows) >= MAX_TRACKED_WINDOWS and target_key not in self._windows:
            oldest_key = next(iter(self._windows))
            self._windows.pop(oldest_key, None)
            self._window_ttls.pop(oldest_key, None)

    @staticmethod
    def build_group_key(
        event: Dict[str, Any],
        group_by_fields: Optional[List[str]] = None,
        exclude_host_fields: bool = False,
    ) -> str:
        """
        Builds a composite string key from the specified event fields.
        Defaults to 'user.name' and 'host.hostname' (or 'user.name' when exclude_host_fields=True).
        """
        if exclude_host_fields:
            fields = [
                f for f in (group_by_fields or [])
                if f not in ("host.hostname", "host.ip")
            ]
            if not fields:
                fields = ["user.name"]
        else:
            fields = group_by_fields if group_by_fields else ["user.name", "host.hostname"]

        parts: List[str] = []
        for field in fields:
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

        self._ensure_capacity(window_key, event_time.timestamp())

        if window_key not in self._windows:
            self._windows[window_key] = []

        self._window_ttls[window_key] = max(1, int(window_seconds))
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
            # Check if there were prior failed logons within [now_ts - window_seconds, now_ts]
            window_key = f"{failed_rule_key}::{group_key}"
            window = self._windows.get(window_key, [])
            now_ts = parse_event_timestamp(event).timestamp()
            cutoff = now_ts - window_seconds
            active_failed = [item for item in window if cutoff <= item[0].timestamp() <= now_ts]

            if len(active_failed) >= failed_threshold:
                # Sequence matched: failed burst followed by successful logon
                matched_events = [item[1] for item in active_failed] + [event]
                # Clear failed logons window after firing to avoid immediate re-trigger on subsequent normal 4624s
                self._windows[window_key] = []
                return True, matched_events

        return False, []

    def check_generic_sequence(
        self,
        rule_id: str,
        group_key: str,
        event: Dict[str, Any],
        sequence_steps: List[Dict[str, Any]],
        window_seconds: int = 120,
    ) -> Tuple[bool, List[Dict[str, Any]]]:
        """
        Evaluates an arbitrary multi-step SEQUENCE rule within window_seconds.
        Each step may be a raw condition dict or a wrapper dict with
        `condition` / `query_conditions` and optional `min_count` / `count`.
        """
        if not sequence_steps:
            return False, []

        from app.engine.evaluator import SafeEvaluator

        event_time = parse_event_timestamp(event)
        now_ts = event_time.timestamp()
        cutoff = now_ts - window_seconds
        seq_key = f"SEQ_GENERIC::{rule_id}::{group_key}"

        self._ensure_capacity(seq_key, now_ts)
        self._window_ttls[seq_key] = max(1, int(window_seconds))

        raw_history = self._windows.get(seq_key, [])
        history = [item for item in raw_history if cutoff <= item[0].timestamp() <= now_ts]

        def _extract_step(step: Dict[str, Any]) -> Tuple[Any, int]:
            for wrapper_key in ("condition", "conditions", "query_conditions", "match"):
                if wrapper_key in step and step[wrapper_key] is not None:
                    cond = step[wrapper_key]
                    break
            else:
                cond = {k: v for k, v in step.items() if k not in ("min_count", "count")}
            count = int(step.get("min_count") or step.get("count") or 1)
            return cond, max(1, count)

        # Determine which step index we are currently waiting for based on matched history
        step_idx = 0
        step_matches = 0
        matched_events: List[Dict[str, Any]] = []
        for _, hist_event in history:
            if step_idx >= len(sequence_steps):
                break
            cond, required_count = _extract_step(sequence_steps[step_idx])
            if SafeEvaluator.evaluate_condition(hist_event, cond):
                matched_events.append(hist_event)
                step_matches += 1
                if step_matches >= required_count:
                    step_idx += 1
                    step_matches = 0

        if step_idx < len(sequence_steps):
            cond, required_count = _extract_step(sequence_steps[step_idx])
            if SafeEvaluator.evaluate_condition(event, cond):
                history.append((event_time, event))
                if len(history) > MAX_WINDOW_EVENTS:
                    history = history[-MAX_WINDOW_EVENTS:]
                matched_events.append(event)
                step_matches += 1
                if step_matches >= required_count:
                    step_idx += 1
            elif step_idx > 0:
                # Refresh Step-0 events when Step 1+ doesn't match so the sequence window slides cleanly
                step0_cond, _ = _extract_step(sequence_steps[0])
                if SafeEvaluator.evaluate_condition(event, step0_cond):
                    history.append((event_time, event))
                    if len(history) > MAX_WINDOW_EVENTS:
                        history = history[-MAX_WINDOW_EVENTS:]

        if step_idx >= len(sequence_steps):
            self._windows[seq_key] = []
            return True, matched_events

        self._windows[seq_key] = history
        return False, []

    def clear(self) -> None:
        """Clears all sliding windows from memory."""
        self._windows.clear()
        self._window_ttls.clear()
