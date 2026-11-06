import time
import pytest
from app.engine.suppression import (
    SuppressionManager,
    generate_fingerprint,
    extract_entity_key
)


def test_deterministic_fingerprint():
    rule_id = "WIN-BRUTE-FORCE-001"
    entity = "host:WORKSTATION-01|user:Administrator"

    fp1 = generate_fingerprint(rule_id, entity)
    fp2 = generate_fingerprint(rule_id, entity)
    # Exact match across calls
    assert fp1 == fp2
    assert len(fp1) == 64  # SHA-256 hex string

    # Case insensitive
    fp3 = generate_fingerprint(rule_id, "host:workstation-01|user:administrator")
    assert fp1 == fp3

    # Distinct entity produces distinct fingerprint
    fp_different = generate_fingerprint(rule_id, "host:WORKSTATION-02|user:Administrator")
    assert fp1 != fp_different


def test_extract_entity_key():
    event = {
        "host": {"hostname": "DESKTOP-DEV"},
        "user": {"name": "alice"},
        "network": {"source_ip": "10.0.0.45"}
    }
    entity_key = extract_entity_key(event)
    assert "host:DESKTOP-DEV" in entity_key
    assert "user:alice" in entity_key
    assert "ip:10.0.0.45" in entity_key


def test_suppression_manager_memory_caching():
    mgr = SuppressionManager()
    fp = "sample_test_fingerprint_abc123"

    # Initially not suppressed
    assert mgr.is_suppressed_memory(fp) is False

    # Suppress for 2 seconds
    mgr.record_suppression(fp, suppression_window_sec=2)
    assert mgr.is_suppressed_memory(fp) is True

    # After expiry, no longer suppressed
    time.sleep(2.1)
    assert mgr.is_suppressed_memory(fp) is False

