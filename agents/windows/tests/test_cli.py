"""
Tests for CLI argument parsing, status output, and command dispatching.
"""

from pathlib import Path
from unittest.mock import MagicMock, patch

from sentinelx_agent.cli import cmd_status, cmd_test_connection
from sentinelx_agent.config import AgentConfig
from sentinelx_agent.security.credentials import save_credentials
from sentinelx_agent.spool.sqlite_spool import SQLiteSpool


def test_cli_status_enrolled(test_config: AgentConfig, capsys):
    save_credentials("agt_status_test", "agk_live_statustest", test_config.gateway_url, test_config.credentials_path)
    spool = SQLiteSpool(test_config.spool_db_path)
    spool.enqueue_events([{"event_uuid": "s1", "source_record_id": 1, "event_id": 4624}], "Security", 1)

    args = MagicMock()
    args.config = str(test_config.data_dir / "agent_config.json")

    # Mock AgentConfig.load to return test_config
    with patch("sentinelx_agent.config.AgentConfig.load", return_value=test_config):
        ret = cmd_status(args)

    assert ret == 0
    captured = capsys.readouterr().out
    assert "ENROLLED" in captured
    assert "agt_status_test" in captured
    assert "Buffered Pending:  1 events" in captured


def test_cli_test_connection_success(test_config: AgentConfig, capsys):
    args = MagicMock()
    args.config = None
    args.gateway = None

    with patch("sentinelx_agent.config.AgentConfig.load", return_value=test_config):
        with patch("sentinelx_agent.client.api_client.SentinelXClient.check_health", return_value={"status": "OK", "version": "1.0.0"}):
            ret = cmd_test_connection(args)

    assert ret == 0
    captured = capsys.readouterr().out
    assert "Gateway connection successful!" in captured
    assert "Status:      OK" in captured

