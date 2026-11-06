"""
SentinelX Agent Runtime Orchestration
Coordinates background event collection, SQLite spooling, batch transmission,
periodic heartbeats, and graceful shutdown handling.
"""

from __future__ import annotations

import logging
import signal
import sys
import threading
import time
from typing import Any, Optional

import psutil  # type: ignore[import-untyped]

from .client.api_client import (
    AgentAuthenticationError,
    AgentRevokedError,
    RateLimitError,
    SentinelXClient,
    compute_backoff,
)
from .collector.base import BaseEventCollector
from .collector.win_event_log import MockEventCollector, WindowsEventLogCollector
from .config import AgentConfig
from .security.credentials import load_credentials
from .spool.sqlite_spool import SQLiteSpool, SpoolFullError

logger = logging.getLogger("sentinelx.runtime")


class AgentRuntime:
    """Core runtime engine for the SentinelX Windows Endpoint Agent."""

    def __init__(
        self,
        config: AgentConfig,
        collector: Optional[BaseEventCollector] = None,
        spool: Optional[SQLiteSpool] = None,
        client: Optional[SentinelXClient] = None,
    ) -> None:
        self.config = config
        self.running = False
        self._shutdown_event = threading.Event()
        self.total_events_sent = 0
        self.backoff_attempt = 0

        # 1. Spool Initialization
        self.spool = spool or SQLiteSpool(
            self.config.spool_db_path,
            max_events=self.config.max_spool_events,
            max_size_mb=self.config.max_spool_size_mb,
        )

        # 2. Collector Initialization
        if collector:
            self.collector = collector
        else:
            if sys.platform == "win32":
                self.collector = WindowsEventLogCollector()
            else:
                self.collector = MockEventCollector()

        # 3. Client Initialization
        self.client = client or SentinelXClient(
            gateway_url=self.config.gateway_url,
            verify_tls=self.config.verify_tls,
            ca_cert_path=self.config.ca_cert_path,
            allow_insecure_http=self.config.allow_insecure_http,
        )

    def load_credentials_and_configure(self) -> bool:
        """Loads encrypted DPAPI credentials and binds them to the client."""
        creds = load_credentials(self.config.credentials_path)
        if not creds:
            logger.error(
                f"No credentials found at {self.config.credentials_path}. "
                f"Run 'sentinelx-agent enroll --token <token>' before starting the agent."
            )
            return False

        agent_id = creds["agent_id"]
        api_key = creds["agent_api_key"]
        gateway_url = creds.get("gateway_url", self.config.gateway_url)

        self.client.gateway_url = gateway_url
        self.client.set_credentials(agent_id, api_key)
        logger.info(f"Loaded credentials for Agent ID: {agent_id}")
        return True

    def start(self) -> None:
        """Starts the agent runtime loops in foreground."""
        if not self.load_credentials_and_configure():
            return

        self.running = True
        self._shutdown_event.clear()

        # Recover any orphaned in-flight events from prior process termination
        recovered = self.spool.recover_in_flight()
        if recovered > 0:
            logger.info(f"Recovered {recovered} in-flight events from prior session into pending queue.")

        logger.info(
            f"SentinelX Windows Endpoint Agent v{self.config.agent_version} started. "
            f"Gateway: {self.config.gateway_url}"
        )

        # Register signal handlers for graceful shutdown
        try:
            signal.signal(signal.SIGINT, self._handle_signal)
            signal.signal(signal.SIGTERM, self._handle_signal)
        except (ValueError, AttributeError):
            pass

        # Spawn worker threads
        collector_thread = threading.Thread(target=self._run_collector_loop, daemon=True, name="CollectorWorker")
        sender_thread = threading.Thread(target=self._run_sender_loop, daemon=True, name="SenderWorker")
        heartbeat_thread = threading.Thread(target=self._run_heartbeat_loop, daemon=True, name="HeartbeatWorker")

        collector_thread.start()
        sender_thread.start()
        heartbeat_thread.start()

        try:
            while self.running and not self._shutdown_event.is_set():
                time.sleep(0.5)
        except KeyboardInterrupt:
            self.stop()

        collector_thread.join(timeout=3.0)
        sender_thread.join(timeout=3.0)
        heartbeat_thread.join(timeout=3.0)
        logger.info("SentinelX Windows Endpoint Agent cleanly terminated.")

    def stop(self) -> None:
        """Signals shutdown to all worker threads."""
        if self.running:
            logger.info("Initiating graceful shutdown...")
            self.running = False
            self._shutdown_event.set()

    def _handle_signal(self, signum: int, _frame: Any) -> None:
        logger.info(f"Received signal {signum}. Stopping agent...")
        self.stop()

    def _run_collector_loop(self) -> None:
        """Periodically queries Windows Event Log channels and buffers into SQLite spool."""
        while self.running and not self._shutdown_event.is_set():
            for channel in self.config.channels:
                if not self.running:
                    break

                try:
                    last_record_id = self.spool.get_checkpoint(channel)
                    events, new_last_id = self.collector.collect_new_events(
                        channel=channel,
                        last_record_id=last_record_id,
                        max_events=self.config.max_batch_size,
                        included_event_ids=self.config.included_event_ids,
                    )

                    if events or new_last_id > last_record_id:
                        self.spool.enqueue_events(
                            events=events,
                            channel=channel,
                            last_record_id=new_last_id,
                        )
                        if events:
                            logger.debug(f"Enqueued {len(events)} events from channel '{channel}'.")

                except SpoolFullError as e:
                    logger.warning(f"Backpressure applied: {e}")
                    # Sleep longer to allow sender to drain spool
                    self._shutdown_event.wait(self.config.batch_flush_interval_sec)
                except Exception as e:
                    logger.error(f"Error during collection on channel '{channel}': {e}")

            self._shutdown_event.wait(self.config.collection_interval_sec)

    def _run_sender_loop(self) -> None:
        """Fetches pending batches from spool and transmits them to the Ingestion Gateway."""
        while self.running and not self._shutdown_event.is_set():
            try:
                batch = self.spool.fetch_pending_batch(limit=self.config.max_batch_size)
                if not batch:
                    self._shutdown_event.wait(self.config.batch_flush_interval_sec)
                    continue

                batch_uuids = [e["event_uuid"] for e in batch]
                logger.debug(f"Transmitting batch of {len(batch)} events to gateway...")

                try:
                    resp = self.client.send_batch(batch)

                    # Gateway returns HTTP 202 with accepted_count and duplicate_count
                    # Both accepted and duplicate records are safely in gateway -> acknowledge them!
                    self.spool.acknowledge_batch(batch_uuids)
                    self.total_events_sent += resp.accepted_count
                    self.backoff_attempt = 0

                    logger.info(
                        f"Batch {resp.batch_id} confirmed (Accepted: {resp.accepted_count}, "
                        f"Duplicates: {resp.duplicate_count}, Rejected: {resp.rejected_count}) "
                        f"in {resp.processing_time_ms}ms."
                    )

                except RateLimitError as rle:
                    logger.warning(f"Gateway rate limit reached: {rle}. Requeuing batch and waiting {rle.retry_after_sec}s.")
                    self.spool.requeue_batch(batch_uuids, str(rle))
                    self._shutdown_event.wait(rle.retry_after_sec)

                except AgentRevokedError as are:
                    logger.critical(f"HALTING TRANSMISSION: {are}")
                    self.spool.requeue_batch(batch_uuids, "Agent Revoked")
                    self.stop()
                    break

                except AgentAuthenticationError as aae:
                    logger.error(f"Authentication failure: {aae}. Requeuing batch.")
                    self.spool.requeue_batch(batch_uuids, str(aae))
                    self._shutdown_event.wait(10.0)

                except Exception as net_err:
                    self.backoff_attempt += 1
                    delay = compute_backoff(self.backoff_attempt)
                    logger.warning(
                        f"Batch transmission failure (attempt {self.backoff_attempt}): {net_err}. "
                        f"Requeuing batch and backing off for {delay:.2f}s."
                    )
                    self.spool.requeue_batch(batch_uuids, str(net_err))
                    self._shutdown_event.wait(delay)

            except Exception as e:
                logger.error(f"Unexpected error in sender loop: {e}")
                self._shutdown_event.wait(self.config.batch_flush_interval_sec)

    def _run_heartbeat_loop(self) -> None:
        """Periodically reports agent resource metrics, spool depth, and health telemetry."""
        while self.running and not self._shutdown_event.is_set():
            try:
                cpu_usage = psutil.cpu_percent(interval=None)
                ram_mb = psutil.virtual_memory().used / (1024 * 1024)
                queue_depth = self.spool.get_queue_depth()

                metrics = {
                    "cpu_usage_pct": round(cpu_usage, 1),
                    "ram_usage_mb": round(ram_mb, 1),
                    "spool_queue_depth": queue_depth,
                    "total_events_sent": self.total_events_sent,
                }

                success = self.client.send_heartbeat(metrics)
                if success:
                    logger.debug(f"Heartbeat ACK: Spool depth={queue_depth}, Sent={self.total_events_sent}")
                else:
                    logger.debug("Heartbeat transmission unacknowledged.")

            except AgentRevokedError:
                logger.critical("Agent revoked during heartbeat. Halting runtime.")
                self.stop()
                break
            except Exception as e:
                logger.debug(f"Heartbeat transmission encountered error: {e}")

            self._shutdown_event.wait(self.config.heartbeat_interval_sec)
