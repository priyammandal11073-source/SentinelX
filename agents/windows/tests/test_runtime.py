"""
Tests for AgentRuntime: event collection, spooling, transmission, and shutdown.
"""

import threading
import time
from pathlib import Path
from unittest.mock import MagicMock, patch

from sentinelx_agent.client.api_client import IngestResponse, SentinelXClient
from sentinelx_agent.collector.win_event_log import MockEventCollector
from sentinelx_agent.config import AgentConfig
from sentinelx_agent.runtime import AgentRuntime
from sentinelx_agent.security.credentials import save_credentials
from sentinelx_agent.spool.sqlite_spool import SQLiteSpool


def test_runtime_pipeline_end_to_end(test_config: AgentConfig):
    # 1. Setup credentials
    save_credentials(
        "agt_runtime_test",
        "agk_live_runtime_key_12345",
        test_config.gateway_url,
        test_config.credentials_path,
    )

    # 2. Setup mock collector with 2 events
    mock_events = [
        {
            "event_uuid": "rt-event-001",
            "source_record_id": 1001,
            "channel": "Security",
            "event_id": 4624,
            "timestamp": "2026-11-06T12:00:00Z",
            "raw_data": {"TargetUserName": "Alice"},
        },
        {
            "event_uuid": "rt-event-002",
            "source_record_id": 1002,
            "channel": "Security",
            "event_id": 4625,
            "timestamp": "2026-11-06T12:01:00Z",
            "raw_data": {"TargetUserName": "Bob"},
        },
    ]
    collector = MockEventCollector(mock_events)
    spool = SQLiteSpool(test_config.spool_db_path)
    client = SentinelXClient(test_config.gateway_url, verify_tls=False)

    # Mock send_batch and send_heartbeat
    client.send_batch = MagicMock(
        return_value=IngestResponse(
            batch_id="bch_rt_01",
            status="ACCEPTED",
            accepted_count=2,
            duplicate_count=0,
            rejected_count=0,
            processing_time_ms=10,
        )
    )
    client.send_heartbeat = MagicMock(return_value=True)

    runtime = AgentRuntime(test_config, collector=collector, spool=spool, client=client)

    # Run runtime in a background thread for 2 seconds
    runtime_thread = threading.Thread(target=runtime.start, daemon=True)
    runtime_thread.start()

    time.sleep(2.0)
    runtime.stop()
    runtime_thread.join(timeout=3.0)

    # Verify that events were collected, transmitted, and acknowledged
    assert client.send_batch.called
    assert spool.get_queue_depth() == 0
    assert spool.get_checkpoint("Security") == 1002
    assert runtime.total_events_sent == 2


def test_runtime_recovers_and_retries_on_gateway_error(test_config: AgentConfig):
    save_credentials(
        "agt_retry_test",
        "agk_live_retry_key_12345",
        test_config.gateway_url,
        test_config.credentials_path,
    )

    # Enqueue an event directly into spool
    spool = SQLiteSpool(test_config.spool_db_path)
    spool.enqueue_events(
        [{"event_uuid": "retry-001", "source_record_id": 500, "event_id": 4624}],
        "Security",
        500,
    )
    assert spool.get_queue_depth() == 1

    client = SentinelXClient(test_config.gateway_url, verify_tls=False)
    # Fail first call with connection error, then succeed
    client.send_batch = MagicMock(side_effect=[
        Exception("Connection refused"),
        IngestResponse("bch_retry", "ACCEPTED", 1, 0, 0, 5),
    ])
    client.send_heartbeat = MagicMock(return_value=True)

    collector = MockEventCollector([])
    runtime = AgentRuntime(test_config, collector=collector, spool=spool, client=client)

    with patch("sentinelx_agent.runtime.compute_backoff", return_value=0.1):
        runtime_thread = threading.Thread(target=runtime.start, daemon=True)
        runtime_thread.start()

        time.sleep(1.0)
        runtime.stop()
        runtime_thread.join(timeout=3.0)

    # After retry, event should be acknowledged
    assert spool.get_queue_depth() == 0
