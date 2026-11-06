import pytest
from datetime import datetime, timezone, timedelta
from typing import Any, Dict


@pytest.fixture
def sample_failed_logon_factory():
    """Factory creating CES 1.0.0 Event 4625 (Failed Logon) documents with offset timestamps."""
    def _create(
        user_name: str = "Administrator",
        hostname: str = "WORKSTATION-01",
        ip: str = "192.168.1.50",
        seconds_offset: int = 0,
        event_uuid: str = None
    ) -> Dict[str, Any]:
        ts = datetime.now(timezone.utc) + timedelta(seconds=seconds_offset)
        return {
            "event_uuid": event_uuid or f"ev_fail_{seconds_offset}_{user_name}",
            "schema_version": "1.0.0",
            "agent_id": "agt_test_01",
            "endpoint_id": "ep_test_01",
            "source_record_id": 1000 + seconds_offset,
            "@timestamp": ts.isoformat(),
            "event": {
                "code": 4625,
                "action": "LogonFailed",
                "category": "authentication",
                "severity": "MEDIUM",
                "provider": "Microsoft-Windows-Security-Auditing",
                "channel": "Security"
            },
            "host": {
                "hostname": hostname,
                "ip": ip,
                "os": "windows",
                "os_version": "Windows 11 Pro 23H2"
            },
            "user": {
                "name": user_name,
                "domain": "CORP",
                "id": "S-1-5-21-123456789-500",
                "logon_type": 3
            },
            "network": {
                "source_ip": ip,
                "source_port": 54321
            },
            "message": f"An account failed to log on. Account: {user_name}, Status: 0xC000006D",
            "source_data": {"Status": "0xC000006D", "SubStatus": "0xC000006A"}
        }
    return _create


@pytest.fixture
def sample_successful_logon_factory():
    """Factory creating CES 1.0.0 Event 4624 (Successful Logon) documents."""
    def _create(
        user_name: str = "Administrator",
        hostname: str = "WORKSTATION-01",
        ip: str = "192.168.1.50",
        logon_type: int = 2,
        seconds_offset: int = 0,
        event_uuid: str = None
    ) -> Dict[str, Any]:
        ts = datetime.now(timezone.utc) + timedelta(seconds=seconds_offset)
        return {
            "event_uuid": event_uuid or f"ev_succ_{seconds_offset}_{user_name}",
            "schema_version": "1.0.0",
            "agent_id": "agt_test_01",
            "endpoint_id": "ep_test_01",
            "source_record_id": 2000 + seconds_offset,
            "@timestamp": ts.isoformat(),
            "event": {
                "code": 4624,
                "action": "LogonSuccess",
                "category": "authentication",
                "severity": "INFORMATIONAL",
                "provider": "Microsoft-Windows-Security-Auditing",
                "channel": "Security"
            },
            "host": {
                "hostname": hostname,
                "ip": ip,
                "os": "windows",
                "os_version": "Windows 11 Pro 23H2"
            },
            "user": {
                "name": user_name,
                "domain": "CORP",
                "id": "S-1-5-21-123456789-500",
                "logon_type": logon_type
            },
            "network": {
                "source_ip": ip,
                "source_port": 54322
            },
            "message": f"An account was successfully logged on. Account: {user_name}, Logon Type: {logon_type}",
            "source_data": {"LogonType": logon_type}
        }
    return _create


@pytest.fixture
def sample_powershell_suspicious_event() -> Dict[str, Any]:
    """CES 1.0.0 Event 4688 representing suspicious encoded PowerShell execution."""
    return {
        "event_uuid": "ev_ps_enc_001",
        "schema_version": "1.0.0",
        "agent_id": "agt_test_01",
        "endpoint_id": "ep_test_01",
        "source_record_id": 3001,
        "@timestamp": datetime.now(timezone.utc).isoformat(),
        "event": {
            "code": 4688,
            "action": "ProcessCreation",
            "category": "process",
            "severity": "HIGH",
            "provider": "Microsoft-Windows-Security-Auditing",
            "channel": "Security"
        },
        "host": {
            "hostname": "WORKSTATION-01",
            "ip": "192.168.1.50",
            "os": "windows"
        },
        "user": {
            "name": "johndoe",
            "domain": "CORP"
        },
        "process": {
            "name": "powershell.exe",
            "path": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
            "command_line": "powershell.exe -ExecutionPolicy Bypass -NoProfile -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkALgBEAG8AdwBuAGwAbwBhAGQAUwB0AHIAaQBuAGcAKAApAA==",
            "pid": 4820,
            "parent_name": "cmd.exe",
            "parent_pid": 2340
        },
        "message": "A new process has been created: powershell.exe with encoded arguments"
    }


@pytest.fixture
def sample_service_created_event() -> Dict[str, Any]:
    """CES 1.0.0 Event 7045 representing new Windows service creation."""
    return {
        "event_uuid": "ev_svc_create_001",
        "schema_version": "1.0.0",
        "agent_id": "agt_test_01",
        "endpoint_id": "ep_test_01",
        "source_record_id": 4001,
        "@timestamp": datetime.now(timezone.utc).isoformat(),
        "event": {
            "code": 7045,
            "action": "ServiceInstalled",
            "category": "system",
            "severity": "MEDIUM",
            "provider": "Service Control Manager",
            "channel": "System"
        },
        "host": {
            "hostname": "WORKSTATION-01",
            "ip": "192.168.1.50",
            "os": "windows"
        },
        "user": {
            "name": "SYSTEM"
        },
        "message": "A service was installed in the system. Service Name: PersistenceSvc",
        "source_data": {
            "ServiceName": "PersistenceSvc",
            "ImagePath": "C:\\Windows\\Temp\\backdoor.exe",
            "ServiceType": "user mode service"
        }
    }


@pytest.fixture
def sample_log_cleared_event() -> Dict[str, Any]:
    """CES 1.0.0 Event 1102 representing audit log cleared."""
    return {
        "event_uuid": "ev_log_clear_001",
        "schema_version": "1.0.0",
        "agent_id": "agt_test_01",
        "endpoint_id": "ep_test_01",
        "source_record_id": 5001,
        "@timestamp": datetime.now(timezone.utc).isoformat(),
        "event": {
            "code": 1102,
            "action": "AuditLogCleared",
            "category": "system",
            "severity": "HIGH",
            "provider": "Microsoft-Windows-Eventlog",
            "channel": "Security"
        },
        "host": {
            "hostname": "WORKSTATION-01",
            "ip": "192.168.1.50",
            "os": "windows"
        },
        "user": {
            "name": "Administrator"
        },
        "message": "The audit log was cleared."
    }

