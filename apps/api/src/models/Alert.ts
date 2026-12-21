import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type AlertStatus =
  | 'NEW'
  | 'ACKNOWLEDGED'
  | 'UNDER_INVESTIGATION'
  | 'CONFIRMED_TRUE_POSITIVE'
  | 'CLOSED_FALSE_POSITIVE'
  | 'RESOLVED'
  | 'ESCALATED';

/**
 * Valid state transition matrix for alert triage workflows.
 */
export const VALID_ALERT_TRANSITIONS: Record<AlertStatus, AlertStatus[]> = {
  NEW: ['ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'CLOSED_FALSE_POSITIVE'],
  ACKNOWLEDGED: ['UNDER_INVESTIGATION', 'RESOLVED', 'CONFIRMED_TRUE_POSITIVE', 'CLOSED_FALSE_POSITIVE'],
  UNDER_INVESTIGATION: ['RESOLVED', 'CONFIRMED_TRUE_POSITIVE', 'CLOSED_FALSE_POSITIVE', 'ESCALATED', 'ACKNOWLEDGED'],
  CONFIRMED_TRUE_POSITIVE: ['RESOLVED', 'ESCALATED', 'UNDER_INVESTIGATION'],
  RESOLVED: ['UNDER_INVESTIGATION', 'NEW'],
  CLOSED_FALSE_POSITIVE: ['UNDER_INVESTIGATION', 'NEW'],
  ESCALATED: ['UNDER_INVESTIGATION', 'RESOLVED'],
};

export interface ITriggerSummary {
  user_name?: string;
  hostname: string;
  source_ip?: string;
  process_name?: string;
  details: string;
}

export interface IEvidenceItem {
  event_uuid: string;
  timestamp: string;
  event_code: number;
  action: string;
  description: string;
  data?: Record<string, any>;
}

export interface IMitreMapping {
  tactic: string;
  technique_id: string;
  technique_name?: string;
}

export interface ITriageEntry {
  author: string;
  action: string;
  notes?: string;
  timestamp: Date;
}

export interface IAlert extends Document {
  _id: Types.ObjectId;
  alert_id: string;
  rule_id: string;
  title: string;
  severity: AlertSeverity;
  confidence: number;
  status: AlertStatus;
  agent_id?: string;
  endpoint_id?: string;
  endpoint_details?: Record<string, any>;
  trigger_event_ids: string[];
  trigger_summary: ITriggerSummary;
  evidence: IEvidenceItem[];
  mitre_mappings: IMitreMapping[];
  threat_intel_matches?: any[];
  assigned_to?: Types.ObjectId;
  incident_id?: Types.ObjectId;
  triage_history: ITriageEntry[];
  suppression_fingerprint: string;
  processing_state?: {
    ti_enriched?: boolean;
    audit_logged?: boolean;
    broadcast_sent?: boolean;
  };
  created_at: Date;
  updated_at: Date;
}

const TriggerSummarySchema = new Schema<ITriggerSummary>(
  {
    user_name: { type: String, default: undefined },
    hostname: { type: String, required: true },
    source_ip: { type: String, default: undefined },
    process_name: { type: String, default: undefined },
    details: { type: String, required: true },
  },
  { _id: false }
);

const EvidenceItemSchema = new Schema<IEvidenceItem>(
  {
    event_uuid: { type: String, required: true },
    timestamp: { type: String, required: true },
    event_code: { type: Number, required: true },
    action: { type: String, required: true },
    description: { type: String, required: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const MitreMappingSchema = new Schema<IMitreMapping>(
  {
    tactic: { type: String, required: true },
    technique_id: { type: String, required: true },
    technique_name: { type: String, default: undefined },
  },
  { _id: false }
);

const TriageEntrySchema = new Schema<ITriageEntry>(
  {
    author: { type: String, required: true },
    action: { type: String, required: true },
    notes: { type: String, default: undefined },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const AlertSchema = new Schema<IAlert>(
  {
    alert_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    rule_id: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'],
      required: true,
      default: 'MEDIUM',
      index: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      default: 80,
    },
    status: {
      type: String,
      enum: [
        'NEW',
        'ACKNOWLEDGED',
        'UNDER_INVESTIGATION',
        'CONFIRMED_TRUE_POSITIVE',
        'CLOSED_FALSE_POSITIVE',
        'RESOLVED',
        'ESCALATED',
      ],
      required: true,
      default: 'NEW',
      index: true,
    },
    agent_id: {
      type: String,
      default: undefined,
    },
    endpoint_id: {
      type: String,
      default: undefined,
    },
    endpoint_details: {
      type: Schema.Types.Mixed,
      default: {},
    },
    trigger_event_ids: {
      type: [String],
      default: [],
    },
    trigger_summary: {
      type: TriggerSummarySchema,
      required: true,
    },
    evidence: {
      type: [EvidenceItemSchema],
      default: [],
    },
    mitre_mappings: {
      type: [MitreMappingSchema],
      default: [],
    },
    threat_intel_matches: {
      type: [Schema.Types.Mixed],
      default: [],
    },
    assigned_to: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    incident_id: {
      type: Schema.Types.ObjectId,
      ref: 'Incident',
      default: undefined,
      index: true,
    },
    triage_history: {
      type: [TriageEntrySchema],
      default: [],
    },
    suppression_fingerprint: {
      type: String,
      required: true,
      index: true,
    },
    processing_state: {
      ti_enriched: { type: Boolean, default: false },
      audit_logged: { type: Boolean, default: false },
      broadcast_sent: { type: Boolean, default: false },
    },
  },
  {
    collection: 'alerts',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound indexes as specified in DATABASE_DESIGN.md
AlertSchema.index({ created_at: -1, status: 1 });
AlertSchema.index({ severity: 1, status: 1 });
AlertSchema.index({ suppression_fingerprint: 1, created_at: -1 });
AlertSchema.index({ 'trigger_summary.hostname': 1, created_at: -1 });
AlertSchema.index({ 'trigger_summary.user_name': 1, created_at: -1 });
AlertSchema.index({ rule_id: 1, created_at: -1 });
AlertSchema.index({ assigned_to: 1, status: 1 });

export const Alert: Model<IAlert> =
  (mongoose.models.Alert as Model<IAlert>) ||
  mongoose.model<IAlert>('Alert', AlertSchema);

