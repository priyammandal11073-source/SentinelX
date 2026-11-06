import { AlertSeverity, AlertStatus } from './alert';

export interface DashboardMetrics {
  total_alerts: number;
  critical_and_high_alerts: number;
  open_triage_alerts: number;
  active_alerts_by_severity: Record<AlertSeverity, number>;
  alerts_by_status: Record<AlertStatus, number>;
  agent_status: {
    online: number;
    offline: number;
    degraded: number;
    total: number;
  };
  total_events: number;
  ingestion_velocity_eps: number;
  time_window: string;
}

export interface AlertTrendPoint {
  timestamp: string;
  total: number;
  CRITICAL: number;
  HIGH: number;
  MEDIUM: number;
  LOW: number;
  INFORMATIONAL: number;
}

export interface AffectedEndpointStat {
  hostname: string;
  total_alerts: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  last_alert_at: string;
  latest_title?: string;
}

export interface SecurityActivityItem {
  id: string;
  type: 'ALERT' | 'AUDIT';
  title: string;
  actor: string;
  target?: string;
  status: string;
  severity?: AlertSeverity;
  timestamp: string;
  details?: Record<string, any>;
}
