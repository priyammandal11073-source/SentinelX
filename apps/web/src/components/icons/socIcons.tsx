import { createSentinelIcon } from './iconBase';

/**
 * SentinelX SOC & Module Iconography
 *
 * Inspired by the Apex Vulpine identity: 24x24 integer grid, 1.75px stroke,
 * 45-degree chamfers, mitered corners, and diamond focal cores.
 */

/** Dashboard — Monitoring overview (chamfered command grid + focal diamond) */
export const DashboardIcon = createSentinelIcon(
  'DashboardIcon',
  <>
    <path d="M3 5L5 3H10V10H3V5Z" />
    <path d="M14 3H19L21 5V10H14V3Z" />
    <path d="M3 14H10V21H5L3 19V14Z" />
    <path d="M17.5 14L21 17.5L17.5 21L14 17.5L17.5 14Z" />
  </>
);

/** Alerts — Security signals & detection notifications (chamfered beacon + pulse) */
export const AlertsIcon = createSentinelIcon(
  'AlertsIcon',
  <>
    <path d="M12 3L21 19L19 21H5L3 19L12 3Z" />
    <path d="M12 9V14" />
    <path d="M12 17L12.01 17" />
  </>
);

/** Incidents — Coordinated response & case handling (faceted containment shield + breach diamond) */
export const IncidentsIcon = createSentinelIcon(
  'IncidentsIcon',
  <>
    <path d="M12 2.5L20 6V12.5C20 17.2 16.4 20.5 12 22C7.6 20.5 4 17.2 4 12.5V6L12 2.5Z" />
    <path d="M12 8.5L15 11.5L12 14.5L9 11.5L12 8.5Z" />
    <path d="M12 16.5V17" />
  </>
);

/** Events — Telemetry & event streams (brackets + sharp telemetry waveform) */
export const EventsIcon = createSentinelIcon(
  'EventsIcon',
  <>
    <path d="M6 4H3V20H6" />
    <path d="M18 4H21V20H18" />
    <path d="M6 12H8.5L10.5 7.5L13.5 16.5L15.5 12H18" />
  </>
);

/** Endpoints — Protected devices (chamfered host chassis + status diamond) */
export const EndpointsIcon = createSentinelIcon(
  'EndpointsIcon',
  <>
    <path d="M3 5L5 3H19L21 5V9H3V5Z" />
    <path d="M3 13H21V19L19 21H5L3 19V13Z" />
    <path d="M7 6H10" />
    <path d="M7 17H11" />
    <path d="M16.5 15.5L18 17L16.5 18.5L15 17L16.5 15.5Z" />
  </>
);

/** Log Sources — Data collection (layered ingestion stack + intake vector) */
export const LogSourcesIcon = createSentinelIcon(
  'LogSourcesIcon',
  <>
    <path d="M4 6L6 4H18L20 6V9H4V6Z" />
    <path d="M4 12H20V15H4V12Z" />
    <path d="M4 18H20V19L18 21H6L4 19V18Z" />
    <path d="M16 6.5H17" />
    <path d="M16 13.5H17" />
  </>
);

/** Threat Intelligence — Indicators & IOC analysis (crosshair reticle + diamond IOC core) */
export const ThreatIntelIcon = createSentinelIcon(
  'ThreatIntelIcon',
  <>
    <path d="M12 2V6" />
    <path d="M12 18V22" />
    <path d="M2 12H6" />
    <path d="M18 12H22" />
    <path d="M5 7L7 5H17L19 7V17L17 19H7L5 17V7Z" />
    <path d="M12 9L15 12L12 15L9 12L12 9Z" />
  </>
);

/** MITRE ATT&CK — Adversary tactics & techniques (3x3 tactical matrix with apex node) */
export const MitreAttackIcon = createSentinelIcon(
  'MitreAttackIcon',
  <>
    <path d="M3 5L5 3H19L21 5V19L19 21H5L3 19V5Z" />
    <path d="M9 3V21" />
    <path d="M15 3V21" />
    <path d="M3 9H21" />
    <path d="M3 15H21" />
  </>
);

/** Detection Rules — Detection logic (chamfered logic processor + diamond core) */
export const DetectionRulesIcon = createSentinelIcon(
  'DetectionRulesIcon',
  <>
    <path d="M6 6H18V18H6V6Z" />
    <path d="M12 9L15 12L12 15L9 12L12 9Z" />
    <path d="M9 2V6" />
    <path d="M15 2V6" />
    <path d="M9 18V22" />
    <path d="M15 18V22" />
    <path d="M2 9H6" />
    <path d="M2 15H6" />
    <path d="M18 9H22" />
    <path d="M18 15H22" />
  </>
);

/** Playbooks — Automated response workflows (branching geometric nodes) */
export const PlaybooksIcon = createSentinelIcon(
  'PlaybooksIcon',
  <>
    <path d="M3 4H9V10H3V4Z" />
    <path d="M15 4H21V10H15V4Z" />
    <path d="M15 14H21V20H15V14Z" />
    <path d="M9 7H15" />
    <path d="M12 7V17H15" />
  </>
);

/** Reports — Analytical reporting & compliance (chamfered dossier + bar metrics) */
export const ReportsIcon = createSentinelIcon(
  'ReportsIcon',
  <>
    <path d="M5 3H15L19 7V21H5V3Z" />
    <path d="M15 3V7H19" />
    <path d="M9 17V13" />
    <path d="M12 17V10" />
    <path d="M15 17V14" />
  </>
);

/** Administration — System control & IAM (dual operator geometry) */
export const AdministrationIcon = createSentinelIcon(
  'AdministrationIcon',
  <>
    <path d="M9 4L12 7L9 10L6 7L9 4Z" />
    <path d="M3 20V16L5 14H13L15 16V20" />
    <path d="M17 5L19.5 7.5L17 10" />
    <path d="M18 14H20L21 15.5V20" />
  </>
);

/** UI Audit — Verification & hardening (faceted shield + sharp check) */
export const UiAuditIcon = createSentinelIcon(
  'UiAuditIcon',
  <>
    <path d="M12 2.5L20 6V12.5C20 17.2 16.4 20.5 12 22C7.6 20.5 4 17.2 4 12.5V6L12 2.5Z" />
    <path d="M8.5 12.5L11 15L15.5 9.5" />
  </>
);

/** Settings — Configuration (octagonal precision gear + diamond center) */
export const SettingsIcon = createSentinelIcon(
  'SettingsIcon',
  <>
    <path d="M12 2V4.5M12 19.5V22M4.9 4.9L6.7 6.7M17.3 17.3L19.1 19.1M2 12H4.5M19.5 12H22M4.9 19.1L6.7 17.3M17.3 6.7L19.1 4.9" />
    <path d="M12 7.5L15.2 8.8L16.5 12L15.2 15.2L12 16.5L8.8 15.2L7.5 12L8.8 8.8L12 7.5Z" />
    <path d="M12 10.5L13.5 12L12 13.5L10.5 12L12 10.5Z" />
  </>
);
