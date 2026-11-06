"""
SentinelX Windows Event Log Parsers
Extracts and normalizes Windows Event XML (Events 4624, 4625, 4688, 7045) into
the SentinelX ingestion payload schema.
"""

from __future__ import annotations

import re
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Optional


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
                # Windows SystemTime is ISO-8601 UTC with up to 7 fractional second digits
                # Normalize to standard ISO format
                try:
                    # Strip excessive nanosecond precision down to microseconds
                    clean_time = re.sub(r"(\.\d{6})\d+", r"\1", sys_time)
                    if clean_time.endswith("Z"):
                        clean_time = clean_time[:-1] + "+00:00"
                    dt = datetime.fromisoformat(clean_time)
                    system_fields["timestamp"] = dt.astimezone(timezone.utc).isoformat()
                except Exception:
                    system_fields["timestamp"] = datetime.now(timezone.utc).isoformat()

    return system_fields


def _extract_event_data(root: ET.Element) -> dict[str, Any]:
    """Extracts EventData or UserData key-value pairs from Windows Event XML."""
    data_dict: dict[str, Any] = {}

    for container in root:
        tag = _strip_xml_namespace(container.tag)
        if tag in ("EventData", "UserData"):
            for item in container:
                item_tag = _strip_xml_namespace(item.tag)
                if item_tag == "Data":
                    name = item.attrib.get("Name")
                    val = item.text.strip() if item.text else ""
                    if name:
                        data_dict[name] = val
                    else:
                        # Unnamed data item
                        data_dict[f"Data_{len(data_dict)}"] = val
                else:
                    # Nested element like UserData child tags
                    data_dict[item_tag] = item.text.strip() if item.text else ""

    return data_dict


def parse_event_xml(
    xml_content: str,
    default_channel: str = "Security",
    fallback_record_id: int = 0,
) -> Optional[dict[str, Any]]:
    """
    Parses a Windows Event Log XML string into a normalized SentinelX event dictionary.
    Returns None if XML parsing fails.
    """
    if not xml_content or not xml_content.strip():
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

    return {
        "event_uuid": str(uuid.uuid4()),
        "source_record_id": record_id,
        "source_provider": provider,
        "channel": channel,
        "event_id": event_id,
        "timestamp": timestamp,
        "raw_data": raw_data,
    }

