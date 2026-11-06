"""
Pytest configuration and shared fixtures for SentinelX Windows Agent tests.
"""

import os
import shutil
import tempfile
from pathlib import Path
from typing import Generator

import pytest

from sentinelx_agent.config import AgentConfig
from sentinelx_agent.spool.sqlite_spool import SQLiteSpool


@pytest.fixture
def temp_dir() -> Generator[Path, None, None]:
    """Provides an isolated temporary directory for test artifacts."""
    tmp = Path(tempfile.mkdtemp(prefix="sentinelx_test_"))
    yield tmp
    shutil.rmtree(tmp, ignore_errors=True)


@pytest.fixture
def test_config(temp_dir: Path) -> AgentConfig:
    """Provides a test agent configuration pointing to an isolated directory."""
    return AgentConfig(
        gateway_url="http://127.0.0.1:3000",
        data_dir=temp_dir,
        spool_db_name="test_spool.db",
        credentials_file_name=".test_creds.enc",
        heartbeat_interval_sec=5,
        batch_flush_interval_sec=1,
        collection_interval_sec=1,
        max_batch_size=10,
        max_spool_events=100,
        max_spool_size_mb=10,
        verify_tls=False,
    )


@pytest.fixture
def spool(temp_dir: Path) -> SQLiteSpool:
    """Provides an isolated SQLite spool instance."""
    return SQLiteSpool(temp_dir / "test_spool.db", max_events=100)

