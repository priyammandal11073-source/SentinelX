import pytest
from app.engine.correlation import SlidingWindowManager, parse_event_timestamp


def test_sliding_window_group_key():
    manager = SlidingWindowManager()

    event = {
        "user": {"name": "Admin"},
        "host": {"hostname": "SRV01"},
        "network": {"source_ip": "10.0.0.1"}
    }

    key = manager.build_group_key(event, ["user.name", "host.hostname"])
    assert key == "admin|srv01"

    # Missing fields fallback gracefully
    empty_event = {}
    fallback_key = manager.build_group_key(empty_event, ["user.name", "host.hostname"])
    assert "unknown_user|unknown_host" == fallback_key


def test_sliding_window_threshold_trigger(sample_failed_logon_factory):
    manager = SlidingWindowManager()
    rule_id = "WIN-BRUTE-FORCE-001"
    group_key = "administrator|workstation-01"

    # Send 4 failed logon events (below threshold of 5)
    for i in range(4):
        event = sample_failed_logon_factory(seconds_offset=i * 2)
        triggered, evidence = manager.check_threshold(
            rule_id=rule_id,
            group_key=group_key,
            event=event,
            threshold_count=5,
            window_seconds=60
        )
        assert triggered is False
        assert len(evidence) == 0

    # 5th failed logon reaches threshold
    fifth_event = sample_failed_logon_factory(seconds_offset=10)
    triggered, evidence = manager.check_threshold(
        rule_id=rule_id,
        group_key=group_key,
        event=fifth_event,
        threshold_count=5,
        window_seconds=60
    )
    assert triggered is True
    assert len(evidence) == 5


def test_sliding_window_prunes_expired_events(sample_failed_logon_factory):
    manager = SlidingWindowManager()
    rule_id = "WIN-BRUTE-FORCE-001"
    group_key = "administrator|workstation-01"

    # Event 1 at offset 0
    ev1 = sample_failed_logon_factory(seconds_offset=0)
    manager.record_event(rule_id, group_key, ev1, window_seconds=10)

    # Event 2 at offset 5
    ev2 = sample_failed_logon_factory(seconds_offset=5)
    manager.record_event(rule_id, group_key, ev2, window_seconds=10)

    # Event 3 at offset 20 (more than 10 seconds after Event 1 and Event 2)
    ev3 = sample_failed_logon_factory(seconds_offset=20)
    active = manager.record_event(rule_id, group_key, ev3, window_seconds=10)

    # Only ev3 should be active in the window
    assert len(active) == 1
    assert active[0]["event_uuid"] == ev3["event_uuid"]


def test_login_burst_sequence_trigger(sample_failed_logon_factory, sample_successful_logon_factory):
    manager = SlidingWindowManager()

    # Send 3 failed logons
    for i in range(3):
        fail_ev = sample_failed_logon_factory(user_name="victim_user", seconds_offset=i * 5)
        triggered, evidence = manager.check_login_burst_sequence(fail_ev, failed_threshold=3, window_seconds=120)
        assert triggered is False

    # Send 1 successful logon for the same user within the window
    succ_ev = sample_successful_logon_factory(user_name="victim_user", seconds_offset=20)
    triggered, evidence = manager.check_login_burst_sequence(succ_ev, failed_threshold=3, window_seconds=120)

    assert triggered is True
    assert len(evidence) == 4  # 3 failed attempts + 1 successful attempt
    assert evidence[-1]["event"]["code"] == 4624


def test_login_burst_sequence_isolated_by_user(sample_failed_logon_factory, sample_successful_logon_factory):
    manager = SlidingWindowManager()

    # 3 failed logons for userA
    for i in range(3):
        fail_ev = sample_failed_logon_factory(user_name="userA", seconds_offset=i * 2)
        manager.check_login_burst_sequence(fail_ev, failed_threshold=3, window_seconds=60)

    # Successful logon for userB should NOT trigger sequence
    succ_ev_b = sample_successful_logon_factory(user_name="userB", seconds_offset=10)
    triggered, evidence = manager.check_login_burst_sequence(succ_ev_b, failed_threshold=3, window_seconds=60)

    assert triggered is False
    assert len(evidence) == 0

