export * from './iconBase';
export * from './socIcons';
export * from './uiIcons';

import type { SentinelIcon } from './iconBase';
import {
  AdministrationIcon,
  AlertsIcon,
  DashboardIcon,
  DetectionRulesIcon,
  EndpointsIcon,
  EventsIcon,
  IncidentsIcon,
  LogSourcesIcon,
  MitreAttackIcon,
  PlaybooksIcon,
  ReportsIcon,
  SettingsIcon,
  ThreatIntelIcon,
  UiAuditIcon,
} from './socIcons';

/**
 * Centralized SentinelX Module Icon Registry
 * Maps route/module IDs to their dedicated Apex Vulpine-aligned icon.
 */
export const SENTINEL_MODULE_ICONS: Record<string, SentinelIcon> = {
  dashboard: DashboardIcon,
  alerts: AlertsIcon,
  incidents: IncidentsIcon,
  events: EventsIcon,
  endpoints: EndpointsIcon,
  'log-sources': LogSourcesIcon,
  'threat-intel': ThreatIntelIcon,
  'mitre-attack': MitreAttackIcon,
  'detection-rules': DetectionRulesIcon,
  playbooks: PlaybooksIcon,
  reports: ReportsIcon,
  admin: AdministrationIcon,
  'ui-audit': UiAuditIcon,
  settings: SettingsIcon,
};
