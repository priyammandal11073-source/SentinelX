# SentinelX — Project Overview

## 1. Executive Summary

**SentinelX** is an enterprise-grade Security Operations Center (SOC) and Security Information and Event Management (SIEM) platform engineered as a modular full-stack web application. Built for real-time security monitoring, threat detection, incident triage, and cyber threat intelligence management, SentinelX bridges the gap between raw telemetry and actionable defensive response.

As a long-term, solo-developed security engineering portfolio project, SentinelX is purposefully architected to demonstrate comprehensive Blue Team capabilities:
- **Telemetry Collection & Normalization:** Native endpoint monitoring agents collecting structured operating system security events.
- **Threat Detection Engineering:** Rule-based detection aligned with the MITRE ATT&CK framework and threat intelligence feeds.
- **Incident Response & Investigation:** Structured incident lifecycle management, evidence preservation, timeline reconstruction, and analyst workflow orchestration.
- **Modern Full-Stack Engineering:** Clean architecture, high-performance API boundaries, real-time reactive UI, and strict application security standards.

---

## 2. Problem Statement & Motivation

Modern organizations face an escalating volume of cyber threats, ranging from commodity credential stuffing and living-off-the-land binaries (LOLBins) to sophisticated multi-stage intrusions. Traditional enterprise SIEM platforms (e.g., Splunk, Microsoft Sentinel, IBM QRadar) often suffer from:
1. **Excessive Complexity & Infrastructure Overhead:** Prohibitive compute and operational overhead that makes rapid deployment, comprehension, and custom tuning difficult for dedicated security teams.
2. **Disconnected Workflows:** Disjointed tools where threat intelligence (CTI), log exploration, detection logic, and incident case management reside in separate silos.
3. **Black-Box Detection:** Obscure proprietary query languages and non-transparent correlation logic that hinder an analyst's ability to understand *why* an alert fired.
4. **Poor Analyst User Experience:** Cluttered, high-friction user interfaces that increase alert fatigue and degrade Mean Time to Detect (MTTD) and Mean Time to Respond (MTTR).

**SentinelX solves these challenges** by delivering a transparent, unified, lightweight, yet powerful security operations platform with an analyst-centric interface, deterministic detection rules, and integrated case management.

---

## 3. Project Goals & Target Outcomes

### 3.1 Primary Goals
- **Demonstrate Practical Blue Team & SOC Skills:** Practical demonstration of log analysis (specifically Windows Security Event IDs like 4624, 4625, 4688, 4672, 7045), threat hunting, alert triage, incident containment, and IOC correlation.
- **Production-Quality Architecture:** Decoupled, modular architecture separating high-throughput ingestion, detection processing, application business logic, and real-time presentation.
- **Industry Standard Alignment:** Direct mapping to the **MITRE ATT&CK Enterprise Matrix** and adherence to common log schemas (ECS/OCSF principles) and standard indicator models.
- **Analyst-Centric Design:** Clean, high-density, professional UI adhering to modern design engineering standards, low cognitive overhead, and responsive micro-interactions.

### 3.2 Target Outcomes
- A fully functional local deployment capable of continuously ingesting genuine security telemetry from a Windows 11 host.
- Reliable detection of simulated security attacks (e.g., brute-force logins, suspicious PowerShell process execution, privilege escalation attempts).
- Real-time alert notifications streamed instantly to an active SOC dashboard without page refreshes.
- Complete auditability of analyst actions and automated detection triggers.

---

## 4. Target User Personas & Roles

SentinelX is designed around standard tier-based Security Operations workflows:

```
+-----------------------------------------------------------------------------------+
|                               SentinelX SOC Roles                                 |
+-------------------+--------------------+--------------------+---------------------+
| Security Analyst  | Incident Responder |    SOC Manager     |    Administrator    |
|     (Tier 1)      |      (Tier 2)      |      (Tier 3)      |   (SecOps / SecEng) |
+-------------------+--------------------+--------------------+---------------------+
| - Monitor queue   | - Lead cases       | - Metrics & trends | - Agent management  |
| - Triage alerts   | - Evidence timeline| - Shift oversight  | - Rule provisioning |
| - Filter false +  | - Containment plans| - SLA tracking     | - RBAC & system cfg |
| - Run IOC queries | - Root cause (RCA) | - Export reports   | - Audit trail audit |
+-------------------+--------------------+--------------------+---------------------+
```

1. **Security Analyst (Tier 1):** Focuses on alert triage, initial event inspection, classifying alerts (True Positive / False Positive), and escalating suspicious activity.
2. **Incident Responder (Tier 2 / Tier 3):** Takes ownership of escalated incidents, reconstructs chronological attack timelines, correlates IOCs, documents investigative findings, and tracks containment and eradication actions.
3. **SOC Manager:** Reviews macro-level metrics (MTTD, MTTR, alert volume trends, team throughput), tracks MITRE ATT&CK coverage, and exports executive compliance reports.
4. **Platform Administrator / Detection Engineer:** Manages endpoint agents, creates and tunes detection rules, configures threat intelligence feeds, manages RBAC users, and audits platform security logs.

---

## 5. Scope & Phased Boundaries

To maintain focus and deliver a robust portfolio project, SentinelX defines strict phase boundaries:

### 5.1 In-Scope (Phase 1 Local MVP)
- **Monitored Endpoint:** Single local Windows 11 endpoint running a lightweight custom Python agent.
- **Event Sources:** Real Windows Security Event Logs collected via Windows APIs (Logon/Logoff, Process Creation with command lines, Privilege Use, System Service Installation).
- **Core Platform:** Node.js/Express application backend, MongoDB persistence layer, Python/FastAPI detection service, and React/Tailwind/shadcn/ui frontend.
- **Core Security Workflows:** Agent enrollment, event normalization, rule evaluation, real-time alert generation via Socket.IO, alert triage queue, incident case creation, and IOC lookup.
- **Threat Intelligence:** Curated internal IOC repository (IPs, domains, hashes) matched against ingested endpoint events.

### 5.2 Out-of-Scope for Initial Release (Future Roadmap)
- Distributed multi-node clustering (Kafka, Kubernetes, multi-tenant databases).
- Heavyweight search clusters (Elasticsearch/OpenSearch) — MongoDB with compound and text indexes is used initially.
- Machine Learning / AI-based anomaly detection — deterministic, transparent rule-based detection is prioritized.
- Active automated endpoint containment (e.g., network isolation or remote process termination) — responses are tracked as workflow actions before automating remediation.
- Native Linux `auditd`/`eBPF` agents (scheduled for Phase 4).

---

## 6. Success Criteria

The SentinelX project will be evaluated against concrete engineering benchmarks:
1. **Telemetry Fidelity:** Ingests and correctly parses structured Windows Event Logs without dropping critical fields (EventID, SubjectUserName, TargetUserName, ProcessCommandLine, LogonType, IpAddress).
2. **Detection Accuracy:** Triggers alerts upon matching defined rules within < 2 seconds of event ingestion.
3. **Zero False Dropping:** Resilient agent queueing that retains local events during backend network disconnection and replays upon reconnection.
4. **Real-Time Responsiveness:** Sub-second latency for alert distribution from detection engine to the browser via Socket.IO.
5. **Architectural Hygiene:** Clean, decoupled services with validated schemas (Pydantic and Zod), zero hardcoded secrets, and exhaustive API contracts.

