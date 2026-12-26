import asyncio
import random
import time
import uuid
import httpx
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.rule import DetectionRuleModel
from app.models.alert import AlertModel, TriggerSummary, EvidenceItem
from app.engine.evaluator import SafeEvaluator, get_nested_field
from app.engine.correlation import SlidingWindowManager, parse_event_timestamp
from app.engine.suppression import SuppressionManager, generate_fingerprint, extract_entity_key
from app.engine.rules_catalog import get_baseline_rules
from app.core.config import settings
from app.core.logging import logger

MAX_EVIDENCE_ITEMS = 25
MAX_CONCURRENT_WEBHOOKS = 10


def _safe_int(value: Any, default: int = 0) -> int:
    if value is None or isinstance(value, bool):
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _safe_optional_str(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    return text if text else None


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
        self.backend_api_url = settings.BACKEND_API_URL if backend_api_url is None else backend_api_url
        self.internal_service_key = settings.INTERNAL_SERVICE_KEY if internal_service_key is None else internal_service_key

        self.rules: Dict[str, DetectionRuleModel] = {}
        self.sliding_windows = SlidingWindowManager()
        self.suppression_mgr = SuppressionManager()
        self._runtime_settings_cache: Dict[str, Any] = {"fetched_at": 0.0, "values": {}}
        self._http_client: Optional[httpx.AsyncClient] = None
        self._in_flight_fingerprints: Set[str] = set()
        self._semaphore_loop: Optional[asyncio.AbstractEventLoop] = None
        self._webhook_semaphore: Optional[asyncio.Semaphore] = None

        # Load baseline rules into memory on initialization
        self.load_catalog_rules()

    def _get_webhook_semaphore(self) -> asyncio.Semaphore:
        loop = asyncio.get_running_loop()
        if self._webhook_semaphore is None or self._semaphore_loop is not loop:
            self._semaphore_loop = loop
            self._webhook_semaphore = asyncio.Semaphore(MAX_CONCURRENT_WEBHOOKS)
        return self._webhook_semaphore

    def _get_http_client(self) -> httpx.AsyncClient:
        if self._http_client is None or self._http_client.is_closed:
            self._http_client = httpx.AsyncClient(timeout=3.0)
        return self._http_client

    async def close(self) -> None:
        if self._http_client is not None and not self._http_client.is_closed:
            await self._http_client.aclose()
            self._http_client = None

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
        Synchronizes active rules from MongoDB detection_rules collection.
        Replaces the in-memory rule map so disabled or deleted rules are pruned.
        Only seeds baseline rules if the collection is completely empty.
        """
        if self.db is None:
            return len(self.rules)

        try:
            total_in_db = await self.db["detection_rules"].count_documents({})
            if total_in_db == 0:
                logger.info("No rules in MongoDB. Seeding baseline rules...")
                from app.engine.rules_catalog import seed_baseline_rules
                await seed_baseline_rules(self.db)
                self.rules = {}
                self.load_catalog_rules()
                return len(self.rules)

            cursor = self.db["detection_rules"].find({"status": {"$in": ["ENABLED", "TESTING"]}})
            synced_rules: Dict[str, DetectionRuleModel] = {}
            async for doc in cursor:
                doc["_id"] = str(doc["_id"])
                try:
                    rule = DetectionRuleModel(**doc)
                    synced_rules[rule.rule_id] = rule
                except Exception as e:
                    logger.error("Failed to parse rule %s: %s", doc.get("rule_id"), str(e))

            # Replace in-memory rules atomically so disabled/deleted rules do not stay active
            self.rules = synced_rules
            logger.info("Synchronized %d active rules from MongoDB (total stored: %d)", len(synced_rules), total_in_db)
            return len(synced_rules)
        except Exception as e:
            logger.warning("Error syncing rules from MongoDB: %s. Using in-memory rules.", str(e))
            return len(self.rules)

    async def process_batch(self, events: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Evaluates a batch of normalized security events.
        Produces structured alerts for rule violations and dispatches webhooks with bounded concurrency.
        """
        start_time = time.perf_counter()
        runtime_cfg = await self._get_runtime_settings()
        auto_suppress = bool(runtime_cfg.get("alert_auto_suppress_duplicates", True))
        evaluated_rules_count = 0
        suppressed_count = 0

        # Snapshot rules to prevent RuntimeError if background sync updates self.rules mid-batch
        rules_snapshot = list(self.rules.items())

        # Sort events chronologically to guarantee correct sliding window processing
        sorted_events = sorted(events, key=lambda e: parse_event_timestamp(e).timestamp())

        pending_deliveries: List[Tuple[AlertModel, DetectionRuleModel, str]] = []

        for event in sorted_events:
            for _rule_id, rule in rules_snapshot:
                if rule.status not in ("ENABLED", "TESTING"):
                    continue

                evaluated_rules_count += 1
                matched = False
                matched_evidence_events: List[Dict[str, Any]] = []
                suppression_fields = rule.detection_logic.group_by_fields

                if rule.rule_type == "SINGLE_EVENT":
                    if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                        matched = True
                        matched_evidence_events = [event]

                elif rule.rule_type == "THRESHOLD_WINDOW":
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
                    if rule.rule_id == "WIN-LOGON-BURST-SUCCESS-004":
                        threshold = rule.detection_logic.threshold_count or 3
                        window_sec = rule.detection_logic.window_seconds or 120
                        matched, matched_evidence_events = self.sliding_windows.check_login_burst_sequence(
                            event=event,
                            failed_threshold=threshold,
                            window_seconds=window_sec
                        )
                    elif rule.detection_logic.sequence_steps:
                        group_key = self.sliding_windows.build_group_key(
                            event,
                            rule.detection_logic.group_by_fields
                        )
                        window_sec = rule.detection_logic.window_seconds or 120
                        matched, matched_evidence_events = self.sliding_windows.check_generic_sequence(
                            rule_id=rule.rule_id,
                            group_key=group_key,
                            event=event,
                            sequence_steps=rule.detection_logic.sequence_steps,
                            window_seconds=window_sec
                        )
                    elif rule.detection_logic.query_conditions:
                        if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                            matched = True
                            matched_evidence_events = [event]

                elif rule.rule_type in ("CROSS_ENDPOINT", "MULTI_EVENT"):
                    # Cross-endpoint correlation across multiple distinct hosts (exclude host fields from default grouping)
                    if SafeEvaluator.evaluate_condition(event, rule.detection_logic.query_conditions):
                        is_cross = rule.rule_type == "CROSS_ENDPOINT"
                        group_key = self.sliding_windows.build_group_key(
                            event,
                            rule.detection_logic.group_by_fields,
                            exclude_host_fields=is_cross,
                        )
                        if is_cross:
                            suppression_fields = [
                                f for f in (rule.detection_logic.group_by_fields or [])
                                if f not in ("host.hostname", "host.ip")
                            ] or ["user.name"]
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
                    entity_key = extract_entity_key(event, suppression_fields)
                    fingerprint = generate_fingerprint(rule.rule_id, entity_key)

                    # Check suppression (honoring alert_auto_suppress_duplicates and in-flight guard)
                    is_supp = False
                    if auto_suppress and rule.suppression_window_sec > 0:
                        if fingerprint in self._in_flight_fingerprints:
                            is_supp = True
                        else:
                            is_supp = await self.suppression_mgr.is_suppressed(
                                fingerprint=fingerprint,
                                suppression_window_sec=rule.suppression_window_sec,
                                db=self.db
                            )

                    if is_supp:
                        suppressed_count += 1
                        logger.debug("Suppressed alert for rule %s entity %s", rule.rule_id, entity_key)
                        continue

                    alert = self._build_alert(rule, event, matched_evidence_events, fingerprint, entity_key)
                    if auto_suppress and rule.suppression_window_sec > 0:
                        self._in_flight_fingerprints.add(fingerprint)
                    pending_deliveries.append((alert, rule, fingerprint))

        # Dispatch webhook notifications & fallback persistence concurrently with bounded semaphore
        generated_alerts: List[AlertModel] = []
        if pending_deliveries:
            semaphore = self._get_webhook_semaphore()
            standalone = (not (self.backend_api_url and self.internal_service_key)) and self.db is None

            async def _deliver_one(
                alert: AlertModel,
                rule: DetectionRuleModel,
                fingerprint: str,
            ) -> AlertModel:
                try:
                    delivered = False
                    persisted = False
                    if self.backend_api_url and self.internal_service_key:
                        async with semaphore:
                            delivered = await self._notify_backend(alert)

                    if not delivered and self.db is not None:
                        persist_res = await self._persist_alert(alert)
                        persisted = persist_res is not False

                    if auto_suppress and (delivered or persisted or standalone):
                        self.suppression_mgr.record_suppression(fingerprint, rule.suppression_window_sec)
                    return alert
                finally:
                    self._in_flight_fingerprints.discard(fingerprint)

            generated_alerts = list(
                await asyncio.gather(
                    *(_deliver_one(alert, rule, fp) for alert, rule, fp in pending_deliveries)
                )
            )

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
        Assembles a standardized SentinelX AlertModel with MITRE ATT&CK mapping and bounded evidence trail.
        """
        alert_id = f"alt_{uuid.uuid4().hex[:12]}"
        user_name = _safe_optional_str(get_nested_field(trigger_event, "user.name"))
        hostname = _safe_optional_str(get_nested_field(trigger_event, "host.hostname")) or "UNKNOWN_HOST"
        source_ip = _safe_optional_str(
            get_nested_field(trigger_event, "network.source_ip") or get_nested_field(trigger_event, "source_ip")
        )
        process_name = _safe_optional_str(get_nested_field(trigger_event, "process.name"))

        matched_event_count = len(evidence_events)
        capped_events = evidence_events[-MAX_EVIDENCE_ITEMS:]

        evidence_items: List[EvidenceItem] = []
        trigger_ids: List[str] = []

        for ev in capped_events:
            ev_uuid = str(ev.get("event_uuid") or ev.get("_id") or uuid.uuid4())
            trigger_ids.append(ev_uuid)
            raw_code = get_nested_field(ev, "event.code")
            event_code = _safe_int(raw_code, default=0)
            evidence_items.append(
                EvidenceItem(
                    event_uuid=ev_uuid,
                    timestamp=str(ev.get("@timestamp") or ev.get("timestamp") or datetime.now(timezone.utc).isoformat()),
                    event_code=event_code,
                    action=str(get_nested_field(ev, "event.action") or "SecurityEvent"),
                    description=str(ev.get("message") or f"Event code {event_code} triggered"),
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
            f"(Evidence count: {matched_event_count}). Entity: {entity_key}"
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

        raw_host = trigger_event.get("host")
        endpoint_details = raw_host if isinstance(raw_host, dict) else {}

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
            matched_event_count=matched_event_count,
            mitre_mappings=mitre_mappings,
            suppression_fingerprint=fingerprint,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc)
        )

    async def _persist_alert(self, alert: AlertModel) -> bool:
        """Saves alert document to MongoDB alerts collection. Returns True on success, False otherwise."""
        if self.db is None:
            return False
        try:
            alert_dict = alert.model_dump(by_alias=True)
            alert_dict.pop("_id", None)
            alert_dict.pop("id", None)
            await self.db["alerts"].insert_one(alert_dict)
            logger.info("Persisted alert %s (rule: %s, severity: %s)", alert.alert_id, alert.rule_id, alert.severity)
            return True
        except Exception as e:
            logger.error("Failed to persist alert %s to MongoDB: %s", alert.alert_id, str(e))
            return False

    async def _notify_backend(self, alert: AlertModel, max_retries: int = 2) -> bool:
        """
        Dispatches a synthesized alert to the Node.js API (authoritative persistence owner)
        with bounded retries and brief jittered backoff for transient network or 5xx failures.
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
        payload["created_at"] = alert.created_at.isoformat()
        payload["updated_at"] = alert.updated_at.isoformat()

        client = self._get_http_client()
        for attempt in range(max_retries + 1):
            try:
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

            if attempt < max_retries:
                delay = 0.25 * (attempt + 1) + random.uniform(0.0, 0.1)
                await asyncio.sleep(delay)

        return False

    async def process_unprocessed_events(self, limit: int = 500) -> Dict[str, Any]:
        """
        Atomically claims unprocessed events from MongoDB security_events collection,
        evaluates them, and marks them as evaluated.
        """
        if self.db is None:
            return {"status": "SKIPPED", "reason": "No database connection"}

        collection = self.db["security_events"]
        claim_id = f"claim_{uuid.uuid4().hex}"
        now = datetime.now(timezone.utc)

        # 1. Select candidate unprocessed, unclaimed event IDs
        candidate_cursor = collection.find(
            {"_detection_evaluated": {"$ne": True}, "_detection_claim": {"$exists": False}},
            {"_id": 1}
        ).sort("@timestamp", 1).limit(limit)

        candidate_ids = []
        async for doc in candidate_cursor:
            candidate_ids.append(doc["_id"])

        if not candidate_ids:
            return {"status": "NO_NEW_EVENTS", "processed_count": 0, "matched_rules_count": 0}

        # 2. Atomically claim only still-unclaimed events to prevent concurrent duplicate evaluation
        await collection.update_many(
            {
                "_id": {"$in": candidate_ids},
                "_detection_evaluated": {"$ne": True},
                "_detection_claim": {"$exists": False},
            },
            {"$set": {"_detection_claim": claim_id, "_detection_claimed_at": now}},
        )

        # 3. Fetch the exact documents owned by this claim
        claimed_cursor = collection.find({"_detection_claim": claim_id}).sort("@timestamp", 1)
        events: List[Dict[str, Any]] = []
        claimed_ids = []
        async for doc in claimed_cursor:
            claimed_ids.append(doc["_id"])
            doc["_id"] = str(doc["_id"])
            events.append(doc)

        if not events:
            return {"status": "NO_NEW_EVENTS", "processed_count": 0, "matched_rules_count": 0}

        try:
            result = await self.process_batch(events)
        except Exception:
            # Release claim on unexpected failure so events can be retried
            try:
                await collection.update_many(
                    {"_id": {"$in": claimed_ids}, "_detection_claim": claim_id},
                    {"$unset": {"_detection_claim": "", "_detection_claimed_at": ""}},
                )
            except Exception as release_err:
                logger.warning("Failed to release event claim %s: %s", claim_id, str(release_err))
            raise

        # 4. Mark claimed events as evaluated in MongoDB
        try:
            await collection.update_many(
                {"_id": {"$in": claimed_ids}},
                {
                    "$set": {"_detection_evaluated": True, "_detection_timestamp": datetime.now(timezone.utc)},
                    "$unset": {"_detection_claim": "", "_detection_claimed_at": ""},
                },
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
        is_valid, err = SafeEvaluator.validate_detection_logic(rule.detection_logic)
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
