from typing import Any, Dict, List
from app.models.rule import DetectionRuleModel
from app.core.logging import logger
from motor.motor_asyncio import AsyncIOMotorDatabase

BASELINE_RULES: List[Dict[str, Any]] = [
    {
        "rule_id": "WIN-BRUTE-FORCE-001",
        "name": "Multiple Failed Windows Logons Detected",
        "description": "Detects 5 or more failed logon attempts (Event ID 4625) for a user on a host within 60 seconds.",
        "severity": "HIGH",
        "status": "ENABLED",
        "rule_type": "THRESHOLD_WINDOW",
        "confidence": 85,
        "detection_logic": {
            "query_conditions": {"event.code": 4625},
            "window_seconds": 60,
            "threshold_count": 5,
            "group_by_fields": ["user.name", "host.hostname"]
        },
        "mitre_techniques": [
            {
                "tactic": "Credential Access",
                "technique_id": "T1110",
                "technique_name": "Brute Force"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    },
    {
        "rule_id": "WIN-POWERSHELL-ENCODED-002",
        "name": "Encoded or Suspicious PowerShell Execution",
        "description": "Detects execution of PowerShell with encoded commands, bypass arguments, or in-memory download strings.",
        "severity": "HIGH",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 90,
        "detection_logic": {
            "query_conditions": {
                "event.code": 4688,
                "process.name": {"$in": ["powershell.exe", "pwsh.exe"]},
                "process.command_line": {
                    "$regex": "-(?:enc|encodedcommand|e)\\s+[A-Za-z0-9+/=]{10,}|downloadstring|iex\\s*\\(|-executionpolicy\\s+bypass"
                }
            }
        },
        "mitre_techniques": [
            {
                "tactic": "Execution",
                "technique_id": "T1059.001",
                "technique_name": "Command and Scripting Interpreter: PowerShell"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    },
    {
        "rule_id": "WIN-SERVICE-CREATED-003",
        "name": "New Windows Service Created",
        "description": "Detects the creation and installation of a new Windows service (Event ID 7045), commonly used for persistence.",
        "severity": "MEDIUM",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 80,
        "detection_logic": {
            "query_conditions": {"event.code": 7045}
        },
        "mitre_techniques": [
            {
                "tactic": "Persistence",
                "technique_id": "T1543.003",
                "technique_name": "Create or Modify System Process: Windows Service"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    },
    {
        "rule_id": "WIN-LOGON-BURST-SUCCESS-004",
        "name": "Suspicious Login Activity: Multiple Failed Logins Followed by Success",
        "description": "Detects multiple failed logon attempts (>= 3) followed immediately by a successful logon within 120 seconds.",
        "severity": "CRITICAL",
        "status": "ENABLED",
        "rule_type": "SEQUENCE",
        "confidence": 95,
        "detection_logic": {
            "query_conditions": {"event.code": {"$in": [4625, 4624]}},
            "window_seconds": 120,
            "threshold_count": 3,
            "group_by_fields": ["user.name", "host.hostname"]
        },
        "mitre_techniques": [
            {
                "tactic": "Initial Access",
                "technique_id": "T1078",
                "technique_name": "Valid Accounts"
            },
            {
                "tactic": "Defense Evasion",
                "technique_id": "T1078.003",
                "technique_name": "Local Accounts"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    },
    {
        "rule_id": "WIN-RDP-SUSPICIOUS-005",
        "name": "Remote Desktop (RDP) Login Activity",
        "description": "Detects interactive Remote Desktop Protocol (RDP) logon (Event ID 4624 with Logon Type 10).",
        "severity": "MEDIUM",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 75,
        "detection_logic": {
            "query_conditions": {
                "event.code": 4624,
                "user.logon_type": 10
            }
        },
        "mitre_techniques": [
            {
                "tactic": "Lateral Movement",
                "technique_id": "T1021.001",
                "technique_name": "Remote Services: Remote Desktop Protocol"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    },
    {
        "rule_id": "WIN-SECURITY-LOG-CLEARED-006",
        "name": "Security Audit Log Cleared",
        "description": "Detects clearing of the Windows Security Event Log (Event ID 1102), an indicator of defense evasion.",
        "severity": "HIGH",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 95,
        "detection_logic": {
            "query_conditions": {"event.code": 1102}
        },
        "mitre_techniques": [
            {
                "tactic": "Defense Evasion",
                "technique_id": "T1070.001",
                "technique_name": "Indicator Removal: Clear Windows Event Logs"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    },
    {
        "rule_id": "WIN-PRIVILEGE-USE-007",
        "name": "Sensitive Privilege Escalation Assigned",
        "description": "Detects special or administrative privileges assigned to a new logon session (Event ID 4672).",
        "severity": "MEDIUM",
        "status": "ENABLED",
        "rule_type": "SINGLE_EVENT",
        "confidence": 70,
        "detection_logic": {
            "query_conditions": {"event.code": 4672}
        },
        "mitre_techniques": [
            {
                "tactic": "Privilege Escalation",
                "technique_id": "T1068",
                "technique_name": "Exploitation for Privilege Escalation"
            }
        ],
        "suppression_window_sec": 300,
        "author": "SentinelX Detection Engineering",
        "version": 1
    }
]


def get_baseline_rules() -> List[DetectionRuleModel]:
    """Returns baseline rules parsed as DetectionRuleModel instances."""
    rules = []
    for r in BASELINE_RULES:
        rules.append(DetectionRuleModel(**r))
    return rules


async def seed_baseline_rules(db: AsyncIOMotorDatabase) -> int:
    """
    Seeds baseline detection rules into MongoDB detection_rules collection if not already present.
    Returns count of rules newly inserted or updated.
    """
    collection = db["detection_rules"]
    inserted_count = 0

    for rule_dict in BASELINE_RULES:
        existing = await collection.find_one({"rule_id": rule_dict["rule_id"]})
        if not existing:
            model = DetectionRuleModel(**rule_dict)
            doc = model.model_dump(by_alias=True)
            doc.pop("_id", None)
            doc.pop("id", None)
            await collection.insert_one(doc)
            inserted_count += 1
            logger.info("Seeded detection rule: %s", rule_dict["rule_id"])

    return inserted_count

