export type OSFamily = 'windows' | 'linux' | 'darwin';
export type EnvironmentTier = 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
export type CriticalityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type EndpointStatus = 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'DISABLED' | 'REVOKED';

export interface INetworkInterface {
  interface_name: string;
  mac_address: string;
  ipv4: string[];
  ipv6?: string[];
}

export interface IOSDetails {
  platform: string;
  release: string;
  build?: string;
  arch: 'x64' | 'arm64' | 'x86';
}

export interface IAgentHealth {
  cpu_usage_pct: number;
  ram_usage_mb: number;
  spool_queue_depth: number;
  total_events_sent: number;
  total_batches_sent: number;
  last_batch_time?: string | null;
}

export interface IActiveAgent {
  agent_id: string;
  version: string;
  status: EndpointStatus;
  health: IAgentHealth;
  last_heartbeat_at: string;
  auth: {
    key_prefix: string;
    enrolled_at: string;
    revoked_at?: string | null;
  };
}

export interface IEndpoint {
  _id: string;
  endpoint_id: string;
  hostname: string;
  os_family: OSFamily;
  os_details: IOSDetails;
  network_interfaces: INetworkInterface[];
  environment: EnvironmentTier;
  criticality: CriticalityLevel;
  is_isolated: boolean;
  is_disabled: boolean;
  first_seen_at: string;
  last_seen_at: string;
  computed_status: EndpointStatus;
  active_agent?: IActiveAgent | null;
  alert_count?: number;
  event_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface EndpointFilterParams {
  search?: string;
  os_family?: string;
  status?: string;
  health?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface EndpointMetrics {
  total: number;
  online: number;
  offline: number;
  degraded: number;
  disabled: number;
  revoked: number;
}

export interface IEndpointSecurityEvent {
  _id: string;
  event_uuid: string;
  '@timestamp': string;
  event: {
    code: number;
    action: string;
    category: string;
    severity: string;
    provider?: string;
    channel?: string;
  };
  host: {
    hostname: string;
    ip?: string;
    os?: string;
  };
  user?: {
    name?: string;
    domain?: string;
  };
  process?: {
    name?: string;
    path?: string;
    command_line?: string;
    pid?: number;
  };
  message: string;
  source_data?: Record<string, unknown>;
  raw?: Record<string, unknown>;
}

