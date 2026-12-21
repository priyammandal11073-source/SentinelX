import time
import uuid
import httpx
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.rule import DetectionRuleModel
from app.models.alert import AlertModel, TriggerSummary, EvidenceItem
from app.engine.evaluator import SafeEvaluator, get_nested_field
from app.engine.correlation import SlidingWindowManager, parse_event_timestamp
from app.engine.suppression import SuppressionManager, generate_fingerprint, extract_entity_key
from app.engine.rules_catalog import get_baseline_rules, BASELINE_RULES
from app.core.config import settings
from app.core.logging import logger


class DetectionEngine:
    """
    Core SentinelX detection engine orchestrator.
    Evaluates normalized security events against active declarative rules,
    maintains correlation windows, suppresses duplicates, and persists alerts.
    """

    def __init__(
        self,
        db: Optional[AsyncIOMotorDatabase] = None,
        backend_api_url: Optional[str] = None,
        internal_service_key: Optional[str] = None
    ):
        self.db = db
        self.backend_api_url = backend_api_url or settings.BACKEND_API_URL
        self.internal_service_key = internal_service_key or settings.INTERNAL_SERVICE_KEY

        self.rules: Dict[str, DetectionRuleModel] = {}
        self.sliding_windows = SlidingWindowManager()
        self.suppression_mgr = SuppressionManager()
        self._runtime_settings_cache: Dict[str, Any] = {"fetched_at": 0.0, "values": {}}

        # Load baseline rules into memory on initialization
        self.load_catalog_rules()

    async def _get_runtime_settings(self) -> Dict[str, Any]:
        """Reads detection runtime settings from MongoDB system_settings with a 15s TTL cache."""
        now = time.monotonic()
        if now - self._runtime_settings_cache["fetched_at"] < 15.0:
            return self._runtime_settings_cache["values"]

        values: Dict[str, Any] = {}
        if self.db is not None:
            try:
                cursor = self.db["system_settings"].find(
                    {"key": {"$in": ["detection_batch_interval_ms", "detection_max_workers", "alert_auto_suppress_duplicates"]}},
                    {"key": 1, "value": 1}
                )
                async for doc in cursor:
                    values[doc["key"]] = doc.get("value")
            except Exception as e:
                logger.debug("Could not read runtime system_settings: %s", str(e))

        self._runtime_settings_cache = {"fetched_at": now, "values": values}
        return values

    def load_catalog_rules(self) -> None:
        """Loads baseline rules into engine memory."""
        for rule in get_baseline_rules():
            self.rules[rule.rule_id] = rule
        logger.info("Loaded %d baseline detection rules into engine", len(self.rules))

    async def sync_rules_from_db(self) -> int:
        """
        Synchronizes enabled rules from MongoDB detection_rules collection.
        If collection is empty or unavailable, retains catalog rules.
        """
        if self.db is None:
            return len(self.rules)

        try:
            cursor = self.db["detection_rules"].find({"status": {"$in": ["ENABLED", "TESTING"]}})
            rules_found = 0
            async for doc in cursor:
                doc["_id"] = str(doc["_id"])
                try:
                    rule = DetectionRuleModel(**doc)
                    self.rules[rule.rule_id] = rule
                    rules_found += 1
                except Exception as e:
                    logger.error("Failed to parse rule %s: %s", doc.get("rule_id"), str(e))

            if rules_found > 0:
                logger.info("Synchronized %d active rules from MongoDB", rules_found)
                return rules_found
            else:
                logger.info("No active rules in MongoDB. Seeding baseline rules...")
                from app.engine.rules_catalog import seed_baseline_rules
                await seed_baseline_rules(self.db)
                self.load_catalog_rules()
                return len(self.rules)
        except Exception as e:
            logger.warning("Error syncing rules from MongoDB: %s. Using in-memory rules.", str(e))
            return len(self.rules)

    async def process_batch(self, events: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Evaluates a batch of normalized security events.
        Produces structured alerts for rule violations.
        """
        start_time = time.perf_counter()
        runtime_cfg = await self._get_runtime_settings()
        auto_suppress = bool(runtime_cfg.get("alert_auto_suppress_duplicates", True))
        evaluated_rules_count = 0
        generated_alerts: List[AlertModel] = []
        suppressed_count = 0

        # Sort events chronologically to guarantee correct sliding window processing
        sorted_events = sorted(events, key=lambda e: parse_event_timestamp(e).timestamp())

        for event in sorted_events:
            for rule_id, rule in self.rules.items():
                if rule.status not in ("ENABLED", "TESTING"):
                    continue

                evaluated_rules_count += 1
                matched = False
                matched_evidence_events: List[Dict[str, Any]] = []

                if rule.rule_type == "SINGLE_EVENT":
                    if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                        matched = True
                        matched_evidence_events = [event]

                elif rule.rule_type == "THRESHOLD_WINDOW":
                    # Check if event matches initial condition
                    if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                        group_key = self.sliding_windows.build_group_key(
                            event,
                            rule.detection_logic.group_by_fields
                        )
                        threshold = rule.detection_logic.threshold_count or 1
                        window_sec = rule.detection_logic.window_seconds or 60
                        matched, matched_evidence_events = self.sliding_windows.check_threshold(
                            rule_id=rule.rule_id,
                            group_key=group_key,
                            event=event,
                            threshold_count=threshold,
                            window_seconds=window_sec
                        )

                elif rule.rule_type == "SEQUENCE":
                    # E.g., failed logons burst followed by success
                    if rule.rule_id == "WIN-LOGON-BURST-SUCCESS-004":
                        threshold = rule.detection_logic.threshold_count or 3
                        window_sec = rule.detection_logic.window_seconds or 120
                        matched, matched_evidence_events = self.sliding_windows.check_login_burst_sequence(
                            event=event,
                            failed_threshold=threshold,
                            window_seconds=window_sec
                        )
                    else:
                        # Generic condition check fallback
                        if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                            matched = True
                            matched_evidence_events = [event]

                elif rule.rule_type in ("CROSS_ENDPOINT", "MULTI_EVENT"):
                    # Cross-endpoint correlation across multiple distinct hosts
                    if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                        group_key = self.sliding_windows.build_group_key(
                            event,
                            rule.detection_logic.group_by_fields
                        )
                        threshold = rule.detection_logic.threshold_count or 2
                        window_sec = rule.detection_logic.window_seconds or 300
                        matched, matched_evidence_events = self.sliding_windows.check_cross_endpoint_threshold(
                            rule_id=rule.rule_id,
                            group_key=group_key,
                            event=event,
                            distinct_endpoint_threshold=threshold,
                            window_seconds=window_sec
                        )

                # Check rule exceptions / exclusions
                if matched and rule.detection_logic.exceptions:
                    for exc in rule.detection_logic.exceptions:
                        if SafeEvaluator.evaluate_condition(event, exc):
                            matched = False
                            matched_evidence_events = []
                            break

                if matched and matched_evidence_events:
                    # Construct entity key for suppression
                    entity_key = extract_entity_key(event, rule.detection_logic.group_by_fields)
                    fingerprint = generate_fingerprint(rule.rule_id, entity_key)

                    # Check suppression (honoring alert_auto_suppress_duplicates setting)
                    is_supp = False
                    if auto_suppress:
                        is_supp = await self.suppression_mgr.is_suppressed(
                            fingerprint=fingerprint,
                            suppression_window_sec=rule.suppression_window_sec,
                            db=self.db
                        )

                    if is_supp:
                        suppressed_count += 1
                        logger.debug("Suppressed alert for rule %s entity %s", rule.rule_id, entity_key)
                        continue

                    # Generate Alert
                    alert = self._build_alert(rule, event, matched_evidence_events, fingerprint, entity_key)

                    # Node.js API is the authoritative alert persistence owner so enrichment,
                    # audit logging, and Socket.IO broadcasts execute reliably.
                    delivered = False
                    if self.backend_api_url and self.internal_service_key:
                        delivered = await self._notify_backend(alert)

                    # Fallback direct MongoDB persistence only when Node.js delivery fails
                    # or when running standalone without backend webhook configuration.
                    if not delivered and self.db is not None:
                        await self._persist_alert(alert)

                    # Update suppression record
                    self.suppression_mgr.record_suppression(fingerprint, rule.suppression_window_sec)
                    generated_alerts.append(alert)

        elapsed_ms = int((time.perf_counter() - start_time) * 1000)

        return {
            "status": "PROCESSED",
            "evaluated_rules_count": evaluated_rules_count,
            "matched_rules_count": len(generated_alerts),
            "suppressed_count": suppressed_count,
            "processing_time_ms": elapsed_ms,
            "alerts": [alert.model_dump(by_alias=True) for alert in generated_alerts]
        }

    def _build_alert(
        self,
        rule: DetectionRuleModel,
        trigger_event: Dict[str, Any],
        evidence_events: List[Dict[str, Any]],
        fingerprint: str,
        entity_key: str
    ) -> AlertModel:
        """
        Assembles a standardized SentinelX AlertModel with MITRE ATT&CK mapping and evidence trail.
        """
        alert_id = f"alt_{uuid.uuid4().hex[:12]}"
        user_name = get_nested_field(trigger_event, "user.name")
        hostname = get_nested_field(trigger_event, "host.hostname") or "UNKNOWN_HOST"
        source_ip = get_nested_field(trigger_event, "network.source_ip") or get_nested_field(trigger_event, "source_ip")
        process_name = get_nested_field(trigger_event, "process.name")

        # Collect evidence items
        evidence_items: List[EvidenceItem] = []
        trigger_ids: List[str] = []

        for ev in evidence_events:
            ev_uuid = str(ev.get("event_uuid") or ev.get("_id") or uuid.uuid4())
            trigger_ids.append(ev_uuid)
            evidence_items.append(
                EvidenceItem(
                    event_uuid=ev_uuid,
                    timestamp=str(ev.get("@timestamp") or ev.get("timestamp") or datetime.now(timezone.utc).isoformat()),
                    event_code=int(get_nested_field(ev, "event.code") or 0),
                    action=str(get_nested_field(ev, "event.action") or "SecurityEvent"),
                    description=str(ev.get("message") or f"Event code {get_nested_field(ev, 'event.code')} triggered"),
                    data={
                        "user": ev.get("user"),
                        "process": ev.get("process"),
                        "network": ev.get("network"),
                        "host": ev.get("host")
                    }
                )
            )

        summary_details = (
            f"Rule '{rule.name}' triggered on host {hostname} "
            f"(Evidence count: {len(evidence_events)}). Entity: {entity_key}"
        )

        trigger_summary = TriggerSummary(
            user_name=user_name,
            hostname=hostname,
            source_ip=source_ip,
            process_name=process_name,
            details=summary_details
        )

        mitre_mappings = [
            {"tactic": m.tactic, "technique_id": m.technique_id, "technique_name": m.technique_name}
            for m in rule.mitre_techniques
        ]

        endpoint_details = trigger_event.get("host", {})

        return AlertModel(
            alert_id=alert_id,
            rule_id=rule.rule_id,
            title=rule.name,
            severity=rule.severity,
            confidence=rule.confidence,
            status="NEW",
            agent_id=str(trigger_event.get("agent_id") or ""),
            endpoint_id=str(trigger_event.get("endpoint_id") or ""),
            endpoint_details=endpoint_details,
            trigger_event_ids=trigger_ids,
            trigger_summary=trigger_summary,
            evidence=evidence_items,
            mitre_mappings=mitre_mappings,
            suppression_fingerprint=fingerprint,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc)
        )

    async def _persist_alert(self, alert: AlertModel) -> None:
        """Saves alert document to MongoDB alerts collection."""
        if self.db is None:
            return
        try:
            alert_dict = alert.model_dump(by_alias=True)
            alert_dict.pop("_id", None)
            alert_dict.pop("id", None)
            await self.db["alerts"].insert_one(alert_dict)
            logger.info("Persisted alert %s (rule: %s, severity: %s)", alert.alert_id, alert.rule_id, alert.severity)
        except Exception as e:
            logger.error("Failed to persist alert %s to MongoDB: %s", alert.alert_id, str(e))

    async def _notify_backend(self, alert: AlertModel, max_retries: int = 2) -> bool:
        """
        Dispatches a synthesized alert to the Node.js API (authoritative persistence owner)
        with bounded retries for transient network or 5xx failures.
        Returns True if the backend accepted the alert, False otherwise.
        """
        webhook_url = f"{self.backend_api_url.rstrip('/')}/api/v1/alerts/internal"
        headers = {
            "Content-Type": "application/json",
            "X-Internal-Service-Key": self.internal_service_key
        }
        payload = alert.model_dump(by_alias=True)
        payload.pop("_id", None)
        payload.pop("id", None)
        # Ensure datetimes are serialized to strings
        payload["created_at"] = alert.created_at.isoformat()
        payload["updated_at"] = alert.updated_at.isoformat()

        for attempt in range(max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=3.0) as client:
                    res = await client.post(webhook_url, json=payload, headers=headers)
                    if res.status_code in (200, 201):
                        logger.debug("Successfully forwarded alert %s to backend", alert.alert_id)
                        return True
                    # Do not retry client errors (4xx) such as auth or validation failures
                    if 400 <= res.status_code < 500:
                        logger.warning(
                            "Backend rejected alert webhook %s with HTTP %d",
                            alert.alert_id,
                            res.status_code
                        )
                        return False
                    logger.warning(
                        "Backend returned HTTP %d for alert webhook %s (attempt %d/%d)",
                        res.status_code,
                        alert.alert_id,
                        attempt + 1,
                        max_retries + 1
                    )
            except Exception as e:
                logger.debug(
                    "Backend notification attempt %d/%d failed (%s)",
                    attempt + 1,
                    max_retries + 1,
                    str(e)
                )

        return False

    async def process_unprocessed_events(self, limit: int = 500) -> Dict[str, Any]:
        """
        Scans MongoDB security_events collection for unprocessed events, evaluates them,
        and marks them as evaluated.
        """
        if self.db is None:
            return {"status": "SKIPPED", "reason": "No database connection"}

        cursor = self.db["security_events"].find(
            {"_detection_evaluated": {"$ne": True}}
        ).sort("@timestamp", 1).limit(limit)

        events: List[Dict[str, Any]] = []
        event_ids = []
        async for doc in cursor:
            event_ids.append(doc["_id"])
            doc["_id"] = str(doc["_id"])
            events.append(doc)

        if not events:
            return {"status": "NO_NEW_EVENTS", "processed_count": 0, "matched_rules_count": 0}

        result = await self.process_batch(events)

        # Mark events as evaluated in MongoDB
        try:
            await self.db["security_events"].update_many(
                {"_id": {"$in": event_ids}},
                {"$set": {"_detection_evaluated": True, "_detection_timestamp": datetime.now(timezone.utc)}}
            )
        except Exception as e:
            logger.warning("Failed to mark events as evaluated: %s", str(e))

        result["processed_count"] = len(events)
        return result

    def test_rule(
        self,
        rule: DetectionRuleModel,
        sample_event: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Safely evaluates a rule against a sample event document.
        Does NOT generate production alerts, touch the database, or pollute sliding windows.
        """
        is_valid, err = SafeEvaluator.validate_syntax(rule.detection_logic.query_conditions)
        if not is_valid:
            return {
                "matched": False,
                "rule_id": rule.rule_id,
                "matched_conditions": [],
                "excluded_by": None,
                "error": err,
                "details": {"syntax_valid": False}
            }

        matched, matched_conditions, excluded_by = SafeEvaluator.evaluate_with_details(
            event=sample_event,
            query_conditions=rule.detection_logic.query_conditions,
            exceptions=rule.detection_logic.exceptions
        )

        return {
            "matched": matched,
            "rule_id": rule.rule_id,
            "matched_conditions": matched_conditions,
            "excluded_by": excluded_by,
            "details": {
                "rule_name": rule.name,
                "severity": rule.severity,
                "confidence": rule.confidence,
                "mitre_techniques": [t.model_dump() for t in rule.mitre_techniques],
                "rule_type": rule.rule_type
            }
        }


