export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING_SETUP';

export interface AdminUserProfile {
  first_name: string;
  last_name: string;
  title?: string;
  department?: string;
}

export interface AdminUserSecurity {
  failed_login_attempts: number;
  lockout_until?: string | null;
  password_changed_at: string;
}

export interface AdminRoleRef {
  _id: string;
  name: string;
  display_name: string;
  is_system_role: boolean;
}

export interface AdminUser {
  _id: string;
  username: string;
  email: string;
  status: UserStatus;
  role_id: AdminRoleRef;
  profile: AdminUserProfile;
  security?: AdminUserSecurity;
  created_at: string;
  updated_at: string;
}

export interface RolePermission {
  module: string;
  actions: ('CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXECUTE')[];
}

export interface AdminRole {
  _id: string;
  name: string;
  display_name: string;
  description: string;
  is_system_role: boolean;
  permissions: RolePermission[];
  user_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface PermissionCatalogItem {
  module: string;
  description: string;
}

export type SettingCategory =
  | 'GENERAL'
  | 'SECURITY'
  | 'AGENT'
  | 'INGESTION'
  | 'DETECTION'
  | 'NOTIFICATION'
  | 'RETENTION';

export type SettingValueType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON';

export interface AdminSystemSetting {
  _id: string;
  key: string;
  value: any;
  value_type: SettingValueType;
  category: SettingCategory;
  description: string;
  is_sensitive: boolean;
  updated_by?: string | null;
  updated_at: string;
}

export interface SystemHealthData {
  timestamp: string;
  api: {
    status: string;
    uptime_seconds: number;
    uptime_formatted: string;
    node_version: string;
    environment: string;
    memory: {
      rss_mb: number;
      heap_total_mb: number;
      heap_used_mb: number;
      external_mb: number;
    };
  };
  database: {
    status: string;
    name: string;
    host: string;
    collections: {
      users: number;
      roles: number;
      security_events: number;
      alerts: number;
      incidents: number;
      endpoints: number;
      agents: number;
      audit_logs: number;
      response_playbooks: number;
    };
  };
  detection_engine: {
    status: string;
    latency_ms: number;
    endpoint: string;
    error?: string | null;
  };
  storage: {
    reports_directory_exists: boolean;
    file_count: number;
    total_size_bytes: number;
    total_size_mb: number;
  };
}

export interface RetentionSummaryData {
  dryRun: boolean;
  executed_at: string;
  preserved_records_count: number;
  targets: Record<
    string,
    {
      eligible: number;
      purged: number;
      cutoff: string;
    }
  >;
}

export interface AuditLogActor {
  user_id?: string | null;
  username: string;
  role?: string;
  ip_address: string;
  user_agent?: string;
}

export interface AuditLogResource {
  collection_name: string;
  resource_id: string;
}

export interface AuditLogEntry {
  _id: string;
  timestamp: string;
  actor: AuditLogActor;
  action: string;
  target_resource: AuditLogResource;
  status: 'SUCCESS' | 'FAILURE';
  change_delta?: {
    before?: Record<string, any>;
    after?: Record<string, any>;
  };
  metadata?: Record<string, any>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}
