export type IndicatorType =
  | 'ipv4'
  | 'ipv6'
  | 'domain'
  | 'url'
  | 'md5'
  | 'sha1'
  | 'sha256'
  | 'filename';

export type IndicatorClassification =
  | 'malware'
  | 'c2'
  | 'phishing'
  | 'scanner'
  | 'ransomware'
  | 'suspicious'
  | 'other';

export type IndicatorSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type IndicatorStatus = 'active' | 'expired' | 'revoked' | 'false_positive';

export interface IIOCNote {
  _id?: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface IThreatIndicator {
  _id: string;
  type: IndicatorType;
  value: string;
  normalizedValue: string;
  classification: IndicatorClassification;
  severity: IndicatorSeverity;
  confidence: number;
  status: IndicatorStatus;
  source: string;
  feedId?: string;
  mitreTechniques: string[];
  tags: string[];
  notes: IIOCNote[];
  firstSeen: string;
  lastSeen: string;
  expiresAt?: string;
  matchCount: number;
  lastMatchedAt?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IThreatIntelMatch {
  indicatorId: string;
  type: IndicatorType;
  value: string;
  classification: IndicatorClassification;
  severity: IndicatorSeverity;
  confidence: number;
  source: string;
  tags: string[];
  matchedAt: string;
}

export interface IThreatFeed {
  _id: string;
  name: string;
  description?: string;
  format: 'csv' | 'json' | 'stix';
  sourceType: 'file_upload' | 'local_paste' | 'optional_url';
  status: 'active' | 'disabled';
  lastImportedAt?: string;
  totalIndicators: number;
  lastImportStats?: {
    added: number;
    updated: number;
    skipped: number;
    errors: number;
  };
  importHistory: {
    _id?: string;
    timestamp: string;
    importedBy: string;
    added: number;
    updated: number;
    skipped: number;
    errors?: number;
    status: 'success' | 'partial' | 'failed';
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface ThreatIntelOverviewMetrics {
  totalActiveIndicators: number;
  totalExpiredIndicators: number;
  totalRevokedIndicators: number;
  totalFalsePositives: number;
  totalMatches24h: number;
  totalMatchesAllTime: number;
  criticalHighCount: number;
  totalFeeds: number;
  byType: Record<IndicatorType, number>;
  bySeverity: Record<IndicatorSeverity, number>;
  byClassification: Record<IndicatorClassification, number>;
}

export interface ThreatIntelFilterParams {
  search?: string;
  type?: string;
  classification?: string;
  severity?: string;
  status?: string;
  source?: string;
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface CreateIndicatorPayload {
  type: IndicatorType;
  value: string;
  classification?: IndicatorClassification;
  severity?: IndicatorSeverity;
  confidence?: number;
  status?: IndicatorStatus;
  source?: string;
  mitreTechniques?: string[];
  tags?: string[];
  expiresAt?: string;
  initialNote?: string;
}

export interface ImportFeedPayload {
  name: string;
  description?: string;
  format: 'csv' | 'json' | 'stix';
  sourceType?: 'file_upload' | 'local_paste';
  rawPayload: string;
  defaultClassification?: IndicatorClassification;
  defaultSeverity?: IndicatorSeverity;
  defaultConfidence?: number;
}

export interface IThreatIntelMatchLog {
  _id: string;
  indicator_id: string;
  indicator_value: string;
  indicator_type: IndicatorType;
  classification: IndicatorClassification;
  severity: IndicatorSeverity;
  confidence: number;
  target_type: 'event' | 'alert';
  target_id: string;
  matched_observable: string;
  source: string;
  tags: string[];
  endpoint_hostname?: string;
  matched_at: string;
  created_at: string;
}
