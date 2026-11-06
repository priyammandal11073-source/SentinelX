# SentinelX — Project Overview

## 1. Project Purpose

**SentinelX** is an enterprise-grade Security Operations Center (SOC) and Security Information and Event Management (SIEM) platform engineered as a modular full-stack web application. Built for real-time security monitoring, threat detection, incident triage, and cyber threat intelligence management, SentinelX bridges the gap between raw endpoint telemetry and actionable defensive response.

As a long-term, solo-developed security engineering portfolio project, SentinelX is purposefully architected to demonstrate comprehensive Blue Team capabilities:
- **Telemetry Collection & Normalization:** Native endpoint monitoring agents collecting structured operating system security events.
- **Threat Detection Engineering:** Deterministic rule-based detection aligned with the MITRE ATT&CK framework and threat intelligence feeds.
- **Incident Response & Investigation:** Structured incident lifecycle management, evidence preservation, timeline reconstruction, and analyst workflow orchestration.
- **Modern Full-Stack Engineering:** Clean architecture, high-performance API boundaries, real-time reactive UI, and strict application security standards.

---

## 2. Problem Statement & Motivation

Modern organizations face an escalating volume of cyber threats, ranging from commodity credential stuffing and living-off-the-land binaries (LOLBins) to sophisticated multi-stage intrusions. Traditional enterprise SIEM platforms (e.g., Splunk, Microsoft Sentinel, IBM QRadar) often suffer from:
1. **Excessive Complexity & Infrastructure Overhead:** Prohibitive compute and operational overhead (heavyweight JVM-based clusters, complex orchestrators) that makes rapid deployment, comprehension, and custom tuning difficult for dedicated security teams.
2. **Disconnected Workflows:** Disjointed tools where threat intelligence (CTI), log exploration, detection logic, and incident case management reside in separate silos.
3. **Black-Box Detection:** Obscure proprietary query languages and non-transparent correlation logic that hinder an analyst's ability to understand *why* an alert fired.
4. **Poor Analyst User Experience:** Cluttered, high-friction user interfaces that increase alert fatigue and degrade Mean Time to Detect (MTTD) and Mean Time to Respond (MTTR).

**SentinelX solves these challenges** by delivering a transparent, unified, lightweight, yet powerful security operations platform with an analyst-centric interface, deterministic detection rules, and integrated case management.

---

## 3. Project Objectives

1. **High-Fidelity Telemetry Ingestion:** Ingest genuine Windows Security Event Logs (Event IDs 4624, 4625, 4688, 4672, 7045) from a monitored host using a custom native Python endpoint agent with local disk spooling and retry resilience.
2. **Standardized Event Normalization:** Parse heterogeneous, operating-system-specific event payloads into a uniform Common Event Schema aligned with Elastic Common Schema (ECS) principles.
3. **Deterministic Detection & Correlation:** Author and evaluate declarative YAML/JSON rules with sliding-window time thresholds (e.g., failed logon bursts, suspicious LOLBin command lines) mapped directly to MITRE ATT&CK techniques.
4. **Real-Time Analyst Operations:** Push alerts and telemetry metrics instantaneously to an active web interface using WebSockets (Socket.IO) with low latency.
5. **Integrated Incident Response:** Provide end-to-end case management, including alert assignment, evidence preservation, chronological timeline reconstruction, and remediation tracking.
6. **Integrated Threat Intelligence:** Ingest and manage Indicators of Compromise (IOCs) with real-time in-memory matching and retrospective threat hunting capabilities across historical events.
7. **Architectural Excellence:** Maintain clean service boundaries, zero hardcoded credentials, strict input validation, and an immutable audit trail for all security-relevant operations.

---

## 4. Target Users & Personas

SentinelX is modeled on standard tier-based Security Operations Center roles:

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

- **Security Analyst (Tier 1):** Focuses on alert triage, initial event inspection, classifying alerts (True Positive / False Positive), and escalating suspicious activity.
- **Incident Responder (Tier 2 / Tier 3):** Takes ownership of escalated incidents, reconstructs chronological attack timelines, correlates IOCs, documents investigative findings, and tracks containment and eradication actions.
- **SOC Manager:** Reviews macro-level metrics (MTTD, MTTR, alert volume trends, team throughput), tracks MITRE ATT&CK coverage, and exports executive compliance reports.
- **Platform Administrator / Detection Engineer:** Manages endpoint agents, creates and tunes detection rules, configures threat intelligence feeds, manages RBAC users, and audits platform security logs.

---

## 5. Scope & Phase Boundaries

To ensure systematic and sustainable execution for a solo developer, SentinelX enforces clear phase boundaries:

### 5.1 In-Scope (Initial Release & Core Platform)
- **Monitored Endpoint:** Single local Windows 11 endpoint running a native Python monitoring agent.
- **Event Sources:** Real Windows Security Event Logs collected via Windows APIs (`winevt` / `win32evtlog`).
- **Core Platform:** Node.js/Express application backend, MongoDB persistence layer, Python/FastAPI detection service, and React/Tailwind/shadcn/ui frontend.
- **Core Security Workflows:** Agent enrollment, event normalization, rule evaluation, real-time alert generation via Socket.IO, alert triage queue, incident case creation, and IOC lookup.
- **Threat Intelligence:** Curated internal IOC repository (IPs, domains, hashes) matched against ingested endpoint events.

### 5.2 Out-of-Scope for Initial Release (Deferred to Later Phases)
- Distributed multi-node clustering (Kafka, Kubernetes, multi-tenant databases).
- Heavyweight search clusters (Elasticsearch/OpenSearch).
- Machine Learning / AI-based anomaly detection — deterministic, transparent rule-based detection is prioritized.
- Active automated endpoint containment (e.g., automated network isolation or process kill) — responses are documented as analyst actions before introducing automated remediation.
- Native Linux `auditd`/`eBPF` agents (scheduled for Phase 4).

---

## 6. Expected Outcomes

- A fully functional local deployment capable of continuously ingesting genuine security telemetry from a Windows 11 host.
- Reliable detection of simulated security attacks (e.g., brute-force logins, suspicious PowerShell process execution, privilege escalation attempts).
- Real-time alert notifications streamed instantly to an active SOC dashboard without page refreshes.
- Complete auditability of analyst actions and automated detection triggers.
- A high-quality, production-ready portfolio codebase demonstrating systems programming, API security, and front-end design engineering.

---

## 7. Project Limitations

To maintain realistic expectations and technical integrity, the following limitations are explicitly documented:

1. **Single-Node Persistence:** The initial architecture uses a single-instance MongoDB deployment. It is not designed for petabyte-scale horizontal log sharding across distributed data centers.
2. **Local Polling / Channel Subscription:** The initial Windows agent operates within user/admin context on Windows 11. It does not employ an in-kernel driver (such as an ELAM or EDR kernel filter driver); telemetry relies on the operating system's built-in event auditing pipeline.
3. **No Dynamic Active Response:** The agent is purely an observer/telemetry forwarder in the initial release. It cannot execute active countermeasures (e.g., terminating processes or isolating network interfaces) to avoid accidental self-denial of service on the developer host.
4. **Deterministic Rule Coverage:** Detection capabilities are bounded by the declarative rules loaded into the engine and known IOCs. The system does not claim to detect zero-day anomalies without an authored signature or matching behavioral threshold.
5. **Local Authentication:** The platform initially uses local database-backed authentication (JWTs with Argon2id/bcrypt) rather than integrating enterprise Single Sign-On (SAML 2.0 / OIDC / Active Directory).

---

## 8. Future Possibilities

As SentinelX evolves beyond the initial local release, the modular architecture provides clear paths for expansion:

1. **Multi-Platform Agent Ecosystem:** Implement a Linux telemetry agent leveraging `auditd` or `eBPF` tracepoints, and a macOS agent utilizing Apple's Endpoint Security Framework (ESF).
2. **Automated Active Response (SOAR):** Introduce bi-directional agent communication allowing analysts to execute validated containment actions (isolate host, kill PID, quarantine file) with multi-factor confirmation.
3. **External Threat Feed Integrations:** Add automated connectors for external Cyber Threat Intelligence (CTI) feeds (AlienVault OTX, MISP, AbuseIPDB, VirusTotal API).
4. **Sigma Rule Compiler:** Build an ingestion translator capable of directly compiling community Sigma rules into native SentinelX MongoDB aggregation / Python detection queries.
5. **Scalable Stream Ingestion:** Optionally swap the internal direct-HTTP webhook with a lightweight message broker (e.g., Redis Streams or NATS) if multi-agent concurrency demands exceed direct HTTP capacity.
6. **Enterprise Identity Integration:** Support OpenID Connect (OIDC) and SAML 2.0 for enterprise identity provider federation (Okta, Azure AD / Microsoft Entra ID).
