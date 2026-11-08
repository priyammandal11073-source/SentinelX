"""
Tests for Windows Event Log XML parsers and CES normalization.
"""

from sentinelx_agent.collector.parsers import parse_event_xml


SAMPLE_4624_XML = """
<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
  <System>
    <Provider Name="Microsoft-Windows-Security-Auditing" Guid="{54849625-5478-4994-a5ba-3e3b0328c30d}" />
    <EventID>4624</EventID>
    <Version>2</Version>
    <Level>0</Level>
    <Task>12544</Task>
    <Opcode>0</Opcode>
    <Keywords>0x8020000000000000</Keywords>
    <TimeCreated SystemTime="2026-11-06T12:00:00.123456789Z" />
    <EventRecordID>849201</EventRecordID>
    <Channel>Security</Channel>
    <Computer>DESKTOP-SECENG1</Computer>
  </System>
  <EventData>
    <Data Name="TargetUserSid">S-1-5-18</Data>
    <Data Name="TargetUserName">SYSTEM</Data>
    <Data Name="TargetDomainName">NT AUTHORITY</Data>
    <Data Name="LogonType">5</Data>
    <Data Name="IpAddress">127.0.0.1</Data>
    <Data Name="IpPort">0</Data>
    <Data Name="ProcessName">C:\\Windows\\System32\\services.exe</Data>
  </EventData>
</Event>
"""

SAMPLE_4625_XML = """
<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
  <System>
    <Provider Name="Microsoft-Windows-Security-Auditing" />
    <EventID>4625</EventID>
    <TimeCreated SystemTime="2026-11-06T12:05:00.000Z" />
    <EventRecordID>849202</EventRecordID>
    <Channel>Security</Channel>
    <Computer>DESKTOP-SECENG1</Computer>
  </System>
  <EventData>
    <Data Name="TargetUserName">Administrator</Data>
    <Data Name="TargetDomainName">WORKGROUP</Data>
    <Data Name="Status">0xC000006D</Data>
    <Data Name="SubStatus">0xC000006A</Data>
    <Data Name="LogonType">2</Data>
    <Data Name="IpAddress">192.168.1.150</Data>
    <Data Name="IpPort">50432</Data>
    <Data Name="ProcessName">C:\\Windows\\System32\\runas.exe</Data>
  </EventData>
</Event>
"""

SAMPLE_4688_XML = """
<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
  <System>
    <Provider Name="Microsoft-Windows-Security-Auditing" />
    <EventID>4688</EventID>
    <TimeCreated SystemTime="2026-11-06T12:10:00.000Z" />
    <EventRecordID>849203</EventRecordID>
    <Channel>Security</Channel>
    <Computer>DESKTOP-SECENG1</Computer>
  </System>
  <EventData>
    <Data Name="SubjectUserName">Analyst1</Data>
    <Data Name="NewProcessName">C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe</Data>
    <Data Name="CommandLine">powershell.exe -ExecutionPolicy Bypass -File test.ps1</Data>
    <Data Name="NewProcessId">0x1a40</Data>
    <Data Name="ParentProcessName">C:\\Windows\\explorer.exe</Data>
  </EventData>
</Event>
"""

SAMPLE_7045_XML = """
<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
  <System>
    <Provider Name="Service Control Manager" />
    <EventID>7045</EventID>
    <TimeCreated SystemTime="2026-11-06T12:15:00.000Z" />
    <EventRecordID>5120</EventRecordID>
    <Channel>System</Channel>
    <Computer>SERVER-DC01</Computer>
  </System>
  <EventData>
    <Data Name="ServiceName">PwnService</Data>
    <Data Name="ImagePath">C:\\Temp\\pwn.exe</Data>
    <Data Name="ServiceType">user mode service</Data>
    <Data Name="StartType">auto start</Data>
    <Data Name="AccountName">LocalSystem</Data>
  </EventData>
</Event>
"""


def test_parse_event_4624_success():
    parsed = parse_event_xml(SAMPLE_4624_XML)
    assert parsed is not None
    assert parsed["event_id"] == 4624
    assert parsed["source_record_id"] == 849201
    assert parsed["channel"] == "Security"
    assert parsed["source_provider"] == "Microsoft-Windows-Security-Auditing"
    assert parsed["raw_data"]["TargetUserName"] == "SYSTEM"
    assert parsed["raw_data"]["LogonType"] == "5"
    assert parsed["raw_data"]["IpAddress"] == "127.0.0.1"
    assert parsed["raw_data"]["ProcessName"] == "C:\\Windows\\System32\\services.exe"
    assert "timestamp" in parsed


def test_parse_event_4625_logon_failure():
    parsed = parse_event_xml(SAMPLE_4625_XML)
    assert parsed is not None
    assert parsed["event_id"] == 4625
    assert parsed["source_record_id"] == 849202
    assert parsed["raw_data"]["TargetUserName"] == "Administrator"
    assert parsed["raw_data"]["Status"] == "0xC000006D"
    assert parsed["raw_data"]["SubStatus"] == "0xC000006A"
    assert parsed["raw_data"]["LogonType"] == "2"
    assert parsed["raw_data"]["IpAddress"] == "192.168.1.150"


def test_parse_event_4688_process_creation():
    parsed = parse_event_xml(SAMPLE_4688_XML)
    assert parsed is not None
    assert parsed["event_id"] == 4688
    assert parsed["source_record_id"] == 849203
    assert parsed["raw_data"]["NewProcessName"].endswith("powershell.exe")
    assert "ExecutionPolicy Bypass" in parsed["raw_data"]["CommandLine"]
    assert parsed["raw_data"]["ParentProcessName"] == "C:\\Windows\\explorer.exe"


def test_parse_event_7045_service_installation():
    parsed = parse_event_xml(SAMPLE_7045_XML, default_channel="System")
    assert parsed is not None
    assert parsed["event_id"] == 7045
    assert parsed["source_record_id"] == 5120
    assert parsed["channel"] == "System"
    assert parsed["raw_data"]["ServiceName"] == "PwnService"
    assert parsed["raw_data"]["ImagePath"] == "C:\\Temp\\pwn.exe"
    assert parsed["raw_data"]["AccountName"] == "LocalSystem"


def test_parse_invalid_xml():
    assert parse_event_xml("") is None
    assert parse_event_xml("not valid xml <<<>>") is None
    assert parse_event_xml("   ") is None


def test_parse_unknown_event_id():
    custom_xml = """
    <Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
      <System>
        <EventID>9999</EventID>
        <EventRecordID>12345</EventRecordID>
        <Channel>Application</Channel>
      </System>
      <EventData>
        <Data Name="CustomKey">CustomValue</Data>
      </EventData>
    </Event>
    """
    parsed = parse_event_xml(custom_xml)
    assert parsed is not None
    assert parsed["event_id"] == 9999
    assert parsed["source_record_id"] == 12345
    assert parsed["channel"] == "Application"
    assert parsed["raw_data"]["CustomKey"] == "CustomValue"

