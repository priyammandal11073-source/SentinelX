import mongoose, { Document, Schema, Types } from 'mongoose';
import './Agent.js';
import './Endpoint.js';

export type EventCategory = 'authentication' | 'process' | 'network' | 'privilege' | 'system' | 'file';
export type EventSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type HostOS = 'windows' | 'linux';

export interface ISecurityEvent extends Document {
  event_uuid: string;
  schema_version: '1.0.0';
  agent_id: Types.ObjectId;
  endpoint_id: Types.ObjectId;
  source_record_id: number;
  '@timestamp': Date;
  ingested_at: Date;
  event: {
    code: number;
    action: string;
    category: EventCategory;
    severity: EventSeverity;
    provider: string;
    channel: string;
  };
  host: {
    hostname: string;
    ip: string;
    os: HostOS;
    os_version?: string;
  };
  user?: {
    name?: string;
    domain?: string;
    id?: string;
    logon_type?: number;
  };
  process?: {
    name?: string;
    path?: string;
    command_line?: string;
    pid?: number;
    parent_name?: string;
    parent_pid?: number;
    hash_sha256?: string;
  };
  network?: {
    source_ip?: string;
    source_port?: number;
    destination_ip?: string;
    destination_port?: number;
    protocol?: string;
  };
  message: string;
  threat_intel_matches?: any[];
  source_data: Record<string, unknown>;
  raw: Record<string, unknown>;
  metadata: {
    batch_id: string;
    agent_version: string;
    normalized_by: string;
    schema_error?: boolean;
  };
}

const SecurityEventSchema = new Schema<ISecurityEvent>(
  {
    event_uuid: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    schema_version: {
      type: String,
      enum: ['1.0.0'],
      default: '1.0.0',
      required: true,
    },
    agent_id: {
      type: Schema.Types.ObjectId,
      ref: 'Agent',
      required: true,
      index: true,
    },
    endpoint_id: {
      type: Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      index: true,
    },
    source_record_id: {
      type: Number,
      required: true,
    },
    '@timestamp': {
      type: Date,
      required: true,
      index: true,
    },
    ingested_at: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    event: {
      code: { type: Number, required: true },
      action: { type: String, required: true, trim: true },
      category: {
        type: String,
        enum: ['authentication', 'process', 'network', 'privilege', 'system', 'file'],
        required: true,
      },
      severity: {
        type: String,
        enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'],
        required: true,
      },
      provider: { type: String, required: true, trim: true },
      channel: { type: String, required: true, trim: true },
    },
    host: {
      hostname: { type: String, required: true, trim: true },
      ip: { type: String, required: true, trim: true },
      os: { type: String, enum: ['windows', 'linux'], required: true },
      os_version: { type: String, trim: true },
    },
    user: {
      name: { type: String, trim: true },
      domain: { type: String, trim: true },
      id: { type: String, trim: true },
      logon_type: { type: Number },
    },
    process: {
      name: { type: String, trim: true },
      path: { type: String, trim: true },
      command_line: { type: String },
      pid: { type: Number },
      parent_name: { type: String, trim: true },
      parent_pid: { type: Number },
      hash_sha256: { type: String, trim: true },
    },
    network: {
      source_ip: { type: String, trim: true },
      source_port: { type: Number },
      destination_ip: { type: String, trim: true },
      destination_port: { type: Number },
      protocol: { type: String, trim: true },
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    threat_intel_matches: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    source_data: {
      type: Schema.Types.Mixed,
      default: {},
    },
    raw: {
      type: Schema.Types.Mixed,
      required: true,
    },
    metadata: {
      batch_id: { type: String, required: true, trim: true },
      agent_version: { type: String, required: true, trim: true },
      normalized_by: { type: String, default: 'sentinelx-ingestion-v1.0.0', required: true },
      schema_error: { type: Boolean, default: false },
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// Compound unique index for strict deduplication across replayed/retried batches
SecurityEventSchema.index(
  { agent_id: 1, source_record_id: 1, '@timestamp': 1 },
  { unique: true, name: 'idx_agent_record_ts_unique' }
);

// Analytical and investigation indexes
SecurityEventSchema.index({ '@timestamp': -1, 'event.code': 1 });
SecurityEventSchema.index({ '@timestamp': -1, 'host.hostname': 1 });
SecurityEventSchema.index({ '@timestamp': -1, 'user.name': 1 });

export const SecurityEvent =
  (mongoose.models.SecurityEvent as mongoose.Model<ISecurityEvent>) ||
  mongoose.model<ISecurityEvent>(
    'SecurityEvent',
    SecurityEventSchema,
    'security_events'
  );

