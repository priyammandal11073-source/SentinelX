"""
SentinelX Windows Event Log Parsers
Extracts and normalizes Windows Event XML (Events 1102, 4624, 4625, 4672, 4688, 7045)
into the SentinelX ingestion payload schema.
"""

from __future__ import annotations

import re
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Optional

MAX_EVENT_XML_BYTES = 1_048_576  # 1 MB ceiling to prevent XML memory exhaustion
_FORBIDDEN_XML_DECL_RE = re.compile(r"<!\s*(?:DOCTYPE|ENTITY)\b", re.IGNORECASE)


def _strip_xml_namespace(tag: str) -> str:
    """Strips XML namespace prefix from tags, e.g. '{http://...}Event' -> 'Event'."""
    return tag.split("}", 1)[1] if "}" in tag else tag


def _extract_system_fields(root: ET.Element) -> dict[str, Any]:
    """Extracts standard System header fields from Windows Event XML."""
    system_fields: dict[str, Any] = {
        "event_id": 0,
        "record_id": 0,
        "provider": "",
        "channel": "",
        "computer": "",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    system_elem = None
    for child in root:
        if _strip_xml_namespace(child.tag) == "System":
            system_elem = child
            break

    if system_elem is None:
        return system_fields

    for elem in system_elem:
        tag_name = _strip_xml_namespace(elem.tag)
        if tag_name == "EventID":
            try:
                system_fields["event_id"] = int(elem.text.strip()) if elem.text else 0
            except ValueError:
                system_fields["event_id"] = 0
        elif tag_name == "EventRecordID":
            try:
                system_fields["record_id"] = int(elem.text.strip()) if elem.text else 0
            except ValueError:
                system_fields["record_id"] = 0
        elif tag_name == "Provider":
            system_fields["provider"] = elem.attrib.get("Name", "")
        elif tag_name == "Channel":
            system_fields["channel"] = elem.text.strip() if elem.text else ""
        elif tag_name == "Computer":
            system_fields["computer"] = elem.text.strip() if elem.text else ""
        elif tag_name == "TimeCreated":
            sys_time = elem.attrib.get("SystemTime")
            if sys_time:
                try:
                    # Strip excessive nanosecond precision down to microseconds
                    clean_time = re.sub(r"(\.\d{6})\d+", r"\1", sys_time.strip())
                    if clean_time.endswith("Z"):
                        clean_time = clean_time[:-1] + "+00:00"
                    dt = datetime.fromisoformat(clean_time)
                    if dt.tzinfo is None:
                        dt = dt.replace(tzinfo=timezone.utc)
                    system_fields["timestamp"] = dt.astimezone(timezone.utc).isoformat()
                except Exception:
                    system_fields["timestamp"] = datetime.now(timezone.utc).isoformat()

    return system_fields


def _extract_nested_elements(elem: ET.Element, target: dict[str, Any], depth: int = 0) -> None:
    """Recursively extracts key-value pairs from EventData and nested UserData structures (e.g. Event 1102)."""
    if depth > 10:
        return
    for item in elem:
        item_tag = _strip_xml_namespace(item.tag)
        if item_tag == "Data":
            name = item.attrib.get("Name")
            val = item.text.strip() if item.text else ""
            if name:
                target[name] = val
            else:
                target[f"Data_{len(target)}"] = val
        elif len(item) > 0:
            _extract_nested_elements(item, target, depth + 1)
        else:
            val = item.text.strip() if item.text else ""
            target[item_tag] = val


def _extract_event_data(root: ET.Element) -> dict[str, Any]:
    """Extracts EventData or nested UserData key-value pairs from Windows Event XML."""
    data_dict: dict[str, Any] = {}

    for container in root:
        tag = _strip_xml_namespace(container.tag)
        if tag in ("EventData", "UserData"):
            _extract_nested_elements(container, data_dict, depth=0)

    return data_dict


def parse_event_xml(
    xml_content: str,
    default_channel: str = "Security",
    fallback_record_id: int = 0,
) -> Optional[dict[str, Any]]:
    """
    Parses a Windows Event Log XML string into a normalized SentinelX event dictionary.
    Rejects oversized XML (>1 MB) and DTD/ENTITY declarations before parsing.
    Returns None if XML parsing fails or is rejected.
    """
    if not xml_content or not xml_content.strip():
        return None

    if len(xml_content.encode("utf-8", errors="ignore")) > MAX_EVENT_XML_BYTES:
        return None

    if _FORBIDDEN_XML_DECL_RE.search(xml_content):
        return None

    try:
        root = ET.fromstring(xml_content)
    except ET.ParseError:
        return None

    system_info = _extract_system_fields(root)
    event_data = _extract_event_data(root)

    event_id = system_info["event_id"]
    record_id = system_info["record_id"] or fallback_record_id
    provider = system_info["provider"] or "Microsoft-Windows-Security-Auditing"
    channel = system_info["channel"] or default_channel
    timestamp = system_info["timestamp"]

    # Normalize specific Event IDs into expected schema fields
    raw_data: dict[str, Any] = dict(event_data)
    raw_data["Computer"] = system_info["computer"]

    if event_id == 4624:
        # Successful Logon
        raw_data.setdefault("TargetUserName", event_data.get("TargetUserName", ""))
        raw_data.setdefault("TargetDomainName", event_data.get("TargetDomainName", ""))
        raw_data.setdefault("LogonType", event_data.get("LogonType", ""))
        raw_data.setdefault("IpAddress", event_data.get("IpAddress", ""))
        raw_data.setdefault("IpPort", event_data.get("IpPort", ""))
        raw_data.setdefault("ProcessName", event_data.get("ProcessName", ""))

    elif event_id == 4625:
        # Failed Logon
        raw_data.setdefault("TargetUserName", event_data.get("TargetUserName", ""))
        raw_data.setdefault("TargetDomainName", event_data.get("TargetDomainName", ""))
        raw_data.setdefault("Status", event_data.get("Status", ""))
        raw_data.setdefault("SubStatus", event_data.get("SubStatus", ""))
        raw_data.setdefault("LogonType", event_data.get("LogonType", ""))
        raw_data.setdefault("IpAddress", event_data.get("IpAddress", ""))
        raw_data.setdefault("IpPort", event_data.get("IpPort", ""))
        raw_data.setdefault("ProcessName", event_data.get("ProcessName", ""))

    elif event_id == 4672:
        # Special Privileges Assigned to New Logon
        raw_data.setdefault("SubjectUserName", event_data.get("SubjectUserName", ""))
        raw_data.setdefault("SubjectDomainName", event_data.get("SubjectDomainName", ""))
        raw_data.setdefault("SubjectUserSid", event_data.get("SubjectUserSid", ""))
        raw_data.setdefault("PrivilegeList", event_data.get("PrivilegeList", ""))

    elif event_id == 4688:
        # Process Creation
        raw_data.setdefault("NewProcessName", event_data.get("NewProcessName", ""))
        raw_data.setdefault("CommandLine", event_data.get("CommandLine", ""))
        raw_data.setdefault("ProcessId", event_data.get("NewProcessId", event_data.get("ProcessId", "")))
        raw_data.setdefault("ParentProcessName", event_data.get("ParentProcessName", ""))
        raw_data.setdefault("SubjectUserName", event_data.get("SubjectUserName", ""))

    elif event_id == 7045:
        # Service Installation (System channel)
        raw_data.setdefault("ServiceName", event_data.get("ServiceName", ""))
        raw_data.setdefault("ImagePath", event_data.get("ImagePath", ""))
        raw_data.setdefault("ServiceType", event_data.get("ServiceType", ""))
        raw_data.setdefault("StartType", event_data.get("StartType", ""))
        raw_data.setdefault("AccountName", event_data.get("AccountName", ""))

    elif event_id == 1102:
        # Audit Log Cleared (UserData/LogFileCleared)
        raw_data.setdefault("SubjectUserName", event_data.get("SubjectUserName", ""))
        raw_data.setdefault("SubjectDomainName", event_data.get("SubjectDomainName", ""))
        raw_data.setdefault("SubjectUserSid", event_data.get("SubjectUserSid", ""))
        raw_data.setdefault("SubjectLogonId", event_data.get("SubjectLogonId", ""))

    return {
        "event_uuid": str(uuid.uuid4()),
        "source_record_id": record_id,
        "source_provider": provider,
        "channel": channel,
        "event_id": event_id,
        "timestamp": timestamp,
        "raw_data": raw_data,
    }
