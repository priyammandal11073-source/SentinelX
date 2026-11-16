export type LogSourceStatus = 'ACTIVE' | 'INACTIVE' | 'WARNING' | 'ERROR';

export interface ILogSourceFilterRules {
  included_event_ids: number[];
  excluded_event_ids: number[];
  max_batch_size: number;
  flush_interval_sec: number;
}

export interface ILogSource {
  id: string;
  source_id: string;
  name: string;
  description: string;
  provider: string;
  channel: string;
  os_type: 'windows' | 'linux';
  is_enabled: boolean;
  status: LogSourceStatus;
  status_reason?: string;
  endpoint_id: string;
  hostname: string;
  agent_id: string;
  agent_status: string;
  last_heartbeat_at: string | null;
  last_event_at: string | null;
  event_count_24h: number;
  event_count_total: number;
  filter_rules: ILogSourceFilterRules;
  created_at: string;
  updated_at: string;
}

export interface LogSourceMetrics {
  total_sources: number;
  active_sources: number;
  warning_sources: number;
  inactive_sources: number;
  error_sources: number;
  events_ingested_24h: number;
  avg_eps: number;
}

export interface LogSourceFilterParams {
  page?: number;
  limit?: number;
  search?: string;
  os_type?: string;
  status?: string;
  provider?: string;
  channel?: string;
  activity?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface CreateLogSourcePayload {
  agent_id?: string;
  endpoint_id?: string;
  name?: string;
  description?: string;
  provider: string;
  channel: string;
  os_type: 'windows' | 'linux';
  filter_rules?: Partial<ILogSourceFilterRules>;
}

export interface UpdateLogSourcePayload {
  name?: string;
  description?: string;
  provider?: string;
  channel?: string;
  filter_rules?: Partial<ILogSourceFilterRules>;
}

export interface LogSourceHourlyVolume {
  timestamp: string;
  count: number;
}

export interface LogSourceDetails extends ILogSource {
  endpoint: {
    id: string;
    endpoint_id: string;
    hostname: string;
    os_family: string;
    os_details?: {
      platform: string;
      release: string;
      arch: string;
    };
    environment: string;
    criticality: string;
    is_isolated: boolean;
    last_seen_at: string;
  } | null;
  agent: {
    id: string;
    agent_id: string;
    version: string;
    status: string;
    health?: {
      cpu_usage_pct: number;
      ram_usage_mb: number;
      spool_queue_depth: number;
      total_events_sent: number;
      total_batches_sent: number;
    };
    last_heartbeat_at: string;
  } | null;
  telemetry: {
    event_count_total: number;
    event_count_24h: number;
    last_event_at: string | null;
    avg_eps: number;
    hourly_volume: LogSourceHourlyVolume[];
  };
  recent_events: Array<{
    _id: string;
    event_uuid: string;
    '@timestamp': string;
    ingested_at: string;
    event: {
      code: number;
      action: string;
      category: string;
      severity: string;
    };
    host: {
      hostname: string;
    };
    message: string;
  }>;
  audit_history: Array<{
    _id: string;
    timestamp: string;
    action: string;
    actor: {
      username: string;
      role?: string;
      ip_address: string;
    };
    status: string;
    change_delta?: {
      before?: Record<string, unknown>;
      after?: Record<string, unknown>;
    };
    metadata?: Record<string, unknown>;
  }>;
}
