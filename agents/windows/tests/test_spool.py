"""
Tests for local SQLite event spool, transactions, FIFO ordering, checkpoints,
in-flight timeouts, and backpressure.
"""

import time
import pytest
from sentinelx_agent.spool.sqlite_spool import SQLiteSpool, SpoolFullError


def test_spool_enqueue_and_fetch(spool: SQLiteSpool):
    events = [
        {
            "event_uuid": "uuid-001",
            "source_record_id": 100,
            "event_id": 4624,
            "timestamp": "2026-11-06T12:00:00Z",
            "raw_data": {"User": "Alice"},
        },
        {
            "event_uuid": "uuid-002",
            "source_record_id": 101,
            "event_id": 4625,
            "timestamp": "2026-11-06T12:01:00Z",
            "raw_data": {"User": "Bob"},
        },
    ]

    enqueued = spool.enqueue_events(events, channel="Security", last_record_id=101)
    assert enqueued == 2
    assert spool.get_queue_depth() == 2
    assert spool.get_checkpoint("Security") == 101

    # Fetch batch of 1
    batch1 = spool.fetch_pending_batch(limit=1)
    assert len(batch1) == 1
    assert batch1[0]["event_uuid"] == "uuid-001"

    # Queue depth remains 2 (1 pending, 1 in-flight)
    assert spool.get_queue_depth() == 2

    # Fetch remaining batch
    batch2 = spool.fetch_pending_batch(limit=10)
    assert len(batch2) == 1
    assert batch2[0]["event_uuid"] == "uuid-002"

    # No more pending
    batch3 = spool.fetch_pending_batch(limit=10)
    assert len(batch3) == 0


def test_spool_acknowledge_batch(spool: SQLiteSpool):
    events = [
        {"event_uuid": "ack-001", "source_record_id": 1, "event_id": 4624},
        {"event_uuid": "ack-002", "source_record_id": 2, "event_id": 4624},
    ]
    spool.enqueue_events(events, "Security", 2)
    assert spool.get_queue_depth() == 2

    fetched = spool.fetch_pending_batch(limit=2)
    assert len(fetched) == 2

    # Acknowledge first event
    acked = spool.acknowledge_batch(["ack-001"])
    assert acked == 1
    assert spool.get_queue_depth() == 1

    # Acknowledge second event
    acked2 = spool.acknowledge_batch(["ack-002"])
    assert acked2 == 1
    assert spool.get_queue_depth() == 0


def test_spool_requeue_and_retry(spool: SQLiteSpool):
    events = [
        {"event_uuid": "req-001", "source_record_id": 10, "event_id": 4624},
    ]
    spool.enqueue_events(events, "Security", 10)

    # Fetch marks it IN_FLIGHT
    batch = spool.fetch_pending_batch(limit=1)
    assert len(batch) == 1

    # Next fetch returns empty because it's IN_FLIGHT
    assert len(spool.fetch_pending_batch(limit=1)) == 0

    # Requeue on failure
    requeued = spool.requeue_batch(["req-001"], error_message="Network Timeout")
    assert requeued == 1

    # Event is now PENDING again and can be fetched
    refetched = spool.fetch_pending_batch(limit=1)
    assert len(refetched) == 1
    assert refetched[0]["event_uuid"] == "req-001"


def test_spool_in_flight_timeout(spool: SQLiteSpool):
    events = [
        {"event_uuid": "timeout-001", "source_record_id": 50, "event_id": 4624},
    ]
    spool.enqueue_events(events, "Security", 50)

    # Fetch marks in-flight with timestamp
    batch = spool.fetch_pending_batch(limit=1)
    assert len(batch) == 1

    # Immediate fetch with timeout 10s should return empty
    assert len(spool.fetch_pending_batch(limit=1, in_flight_timeout_sec=10.0)) == 0

    # Fetch with timeout 0s should reclaim timed-out in-flight event
    reclaimed = spool.fetch_pending_batch(limit=1, in_flight_timeout_sec=0.0)
    assert len(reclaimed) == 1
    assert reclaimed[0]["event_uuid"] == "timeout-001"


def test_spool_recover_in_flight_on_restart(spool: SQLiteSpool):
    events = [
        {"event_uuid": "restart-001", "source_record_id": 77, "event_id": 4624},
    ]
    spool.enqueue_events(events, "Security", 77)
    spool.fetch_pending_batch(limit=1)

    # Simulate restart
    recovered = spool.recover_in_flight()
    assert recovered == 1

    # Now it can be fetched immediately
    fetched = spool.fetch_pending_batch(limit=1)
    assert len(fetched) == 1


def test_spool_backpressure_max_events(temp_dir):
    # Spool with max 3 events
    tight_spool = SQLiteSpool(temp_dir / "tight_spool.db", max_events=3)

    events = [
        {"event_uuid": f"bp-{i}", "source_record_id": i, "event_id": 4624}
        for i in range(3)
    ]
    tight_spool.enqueue_events(events, "Security", 3)
    assert tight_spool.get_queue_depth() == 3

    # Attempting to enqueue 4th event must raise SpoolFullError
    with pytest.raises(SpoolFullError) as exc_info:
        tight_spool.enqueue_events(
            [{"event_uuid": "bp-overflow", "source_record_id": 4, "event_id": 4624}],
            "Security",
            4,
        )
    assert "Spool queue ceiling reached" in str(exc_info.value)


def test_spool_checkpoint_persistence(spool: SQLiteSpool):
    assert spool.get_checkpoint("System") == 0
    spool.enqueue_events([], "System", 500, last_timestamp="2026-11-06T12:00:00Z")
    assert spool.get_checkpoint("System") == 500

    # Updating checkpoint to higher value
    spool.enqueue_events([], "System", 550)
    assert spool.get_checkpoint("System") == 550

