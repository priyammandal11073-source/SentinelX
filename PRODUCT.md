# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Security Operations Center (SOC) analysts, Blue Team responders, and detection engineers working prolonged operational shifts who need to monitor live endpoint telemetry, triage incoming alerts, investigate incidents, manage indicators of compromise (IOCs), and track detection coverage.

## Product Purpose

SentinelX is a full-stack Security Operations & Threat Intelligence Platform (SOC/SIEM) that unifies endpoint telemetry collection, deterministic rule-based threat detection, real-time alert triage, incident case management, threat intelligence matching, MITRE ATT&CK coverage, playbooks, and compliance reporting in one cohesive web application.

## Positioning

A lightweight, modular, maintainable SOC/SIEM platform delivering authentic endpoint telemetry, transparent MITRE ATT&CK-aligned detection, and analyst-centric investigation workflows without heavy enterprise infrastructure overhead.

## Operating Context

Browser-based Single Page Application (`apps/web`) backed by Node.js/Express, Socket.IO real-time streaming, MongoDB, and a Python/FastAPI detection service. Includes public Landing and Login pages plus authenticated operational views: Dashboard, Alerts, Incidents, Events, Endpoints, Log Sources, Threat Intelligence, MITRE ATT&CK, Detection Rules, Playbooks, Reports, Administration, UI Audit, and Settings.

## Capabilities and Constraints

- Preserve all existing routes, link targets, permission checks, and role gates.
- Keep live data indicators intact, including live Alerts/Incidents badge counts and the top bar's "Pipeline: EPS" chip.
- Sidebar design and grouping follow the "Kill-Chain Spine" specification in `DESIGN.md` (MONITOR, INVESTIGATE, OPERATE, pinned system cluster, single header collapse toggle).
- High-density operational workflows require clear hierarchy and low cognitive fatigue during extended shifts.

## Brand Commitments

- Product name: SentinelX.
- Incumbent sidebar design specification: `DESIGN.md`.

## Evidence on Hand

- Implemented web application routes and modules in `apps/web/src/App.tsx` and `apps/web/src/pages/`.
- Platform architecture and capability inventory in `README.md`.
- Sidebar "Kill-Chain Spine" design specification in `DESIGN.md`.

## Product Principles

- Protect operational continuity: never remove or break routes, role gates, or live pipeline/alert indicators without explicit confirmation.
- Optimize for glanceability and scanability under dense, real-time security telemetry.
- Keep threat detection and incident timelines transparent and auditable.
- Keep motion restrained, purposeful, and respectful of reduced-motion preferences.

## Accessibility & Inclusion

- Respects user reduced-motion preferences across the UI via `PreferencesContext` and `MotionConfig`.
