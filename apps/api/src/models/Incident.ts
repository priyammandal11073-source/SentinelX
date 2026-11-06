import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';
import './Alert.js';
import './Endpoint.js';
import { IMitreTechnique } from './DetectionRule.js';

export type IncidentSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type IncidentPriority = 'P1' | 'P2' | 'P3' | 'P4';
export type IncidentStatus =
  | 'NEW'
  | 'OPEN'
  | 'INVESTIGATING'
  | 'CONTAINED'
  | 'RESOLVED'
  | 'CLOSED';

export type IncidentClassification =
  | 'TRUE_POSITIVE'
  | 'FALSE_POSITIVE'
  | 'BENIGN_SUSPICIOUS'
  | 'UNCLASSIFIED'
  | 'SECURITY_INCIDENT';

export const VALID_INCIDENT_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  NEW: ['OPEN', 'INVESTIGATING'],
  OPEN: ['INVESTIGATING', 'CONTAINED', 'RESOLVED', 'CLOSED'],
  INVESTIGATING: ['CONTAINED', 'RESOLVED', 'CLOSED'],
  CONTAINED: ['INVESTIGATING', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'INVESTIGATING'], // Reopen to investigating
  CLOSED: ['INVESTIGATING'], // Reopen to investigating
};

export interface IIncidentTimelineEntry {
  id?: string;
  timestamp: Date;
  type:
    | 'CREATED'
    | 'ALERT_ADDED'
    | 'ALERT_REMOVED'
    | 'STATUS_CHANGE'
    | 'ASSIGNMENT'
    | 'COMMENT'
    | 'CONTAINMENT'
    | 'REOPENED'
    | 'CLASSIFICATION_CHANGE';
  author: string;
  title: string;
  description: string;
  data?: Record<string, any>;
}

export interface IIncidentComment {
  id?: string;
  author: string;
  user_id?: Types.ObjectId | null;
  content: string;
  created_at: Date;
}

export interface IAffectedEndpoint {
  endpoint_id?: Types.ObjectId;
  hostname: string;
  ip?: string;
  os?: string;
}

export interface IIncident extends Document {
  incident_id: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  priority: IncidentPriority;
  status: IncidentStatus;
  classification: IncidentClassification;
  assigned_to?: Types.ObjectId | null;
  assigned_by?: Types.ObjectId | null;
  assigned_at?: Date | null;
  created_by: Types.ObjectId;
  alert_ids: string[];
  affected_endpoints: IAffectedEndpoint[];
  affected_users: string[];
  mitre_techniques: IMitreTechnique[];
  timeline: IIncidentTimelineEntry[];
  comments: IIncidentComment[];
  containment_notes?: string;
  closure_reason?: string;
  closure_notes?: string;
  closed_at?: Date | null;
  closed_by?: Types.ObjectId | null;
  resolved_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}

const IncidentTimelineSchema = new Schema<IIncidentTimelineEntry>(
  {
    timestamp: { type: Date, default: Date.now, required: true },
    type: {
      type: String,
      enum: [
        'CREATED',
        'ALERT_ADDED',
        'ALERT_REMOVED',
        'STATUS_CHANGE',
        'ASSIGNMENT',
        'COMMENT',
        'CONTAINMENT',
        'REOPENED',
        'CLASSIFICATION_CHANGE',
      ],
      required: true,
    },
    author: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: true }
);

const IncidentCommentSchema = new Schema<IIncidentComment>(
  {
    author: { type: String, required: true, trim: true },
    user_id: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    content: { type: String, required: true, trim: true },
    created_at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const AffectedEndpointSchema = new Schema<IAffectedEndpoint>(
  {
    endpoint_id: { type: Schema.Types.ObjectId, ref: 'Endpoint' },
    hostname: { type: String, required: true, trim: true },
    ip: { type: String, trim: true },
    os: { type: String, trim: true },
  },
  { _id: false }
);

const MitreTechniqueSchema = new Schema<IMitreTechnique>(
  {
    tactic: { type: String, required: true, trim: true },
    technique_id: { type: String, required: true, trim: true },
    technique_name: { type: String, trim: true },
  },
  { _id: false }
);

const IncidentSchema = new Schema<IIncident>(
  {
    incident_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 250,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
    },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'],
      required: true,
      default: 'MEDIUM',
      index: true,
    },
    priority: {
      type: String,
      enum: ['P1', 'P2', 'P3', 'P4'],
      required: true,
      default: 'P3',
      index: true,
    },
    status: {
      type: String,
      enum: ['NEW', 'OPEN', 'INVESTIGATING', 'CONTAINED', 'RESOLVED', 'CLOSED'],
      required: true,
      default: 'NEW',
      index: true,
    },
    classification: {
      type: String,
      enum: ['TRUE_POSITIVE', 'FALSE_POSITIVE', 'BENIGN_SUSPICIOUS', 'UNCLASSIFIED', 'SECURITY_INCIDENT'],
      required: true,
      default: 'UNCLASSIFIED',
      index: true,
    },
    assigned_to: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    assigned_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assigned_at: {
      type: Date,
      default: null,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    alert_ids: {
      type: [String],
      default: [],
      index: true,
    },
    affected_endpoints: {
      type: [AffectedEndpointSchema],
      default: [],
    },
    affected_users: {
      type: [String],
      default: [],
      index: true,
    },
    mitre_techniques: {
      type: [MitreTechniqueSchema],
      default: [],
    },
    timeline: {
      type: [IncidentTimelineSchema],
      default: [],
    },
    comments: {
      type: [IncidentCommentSchema],
      default: [],
    },
    containment_notes: {
      type: String,
      trim: true,
      default: null,
    },
    closure_reason: {
      type: String,
      trim: true,
      default: null,
    },
    closure_notes: {
      type: String,
      trim: true,
      default: null,
    },
    closed_at: {
      type: Date,
      default: null,
    },
    closed_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolved_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound and search indexes
IncidentSchema.index({ status: 1, severity: 1, created_at: -1 });
IncidentSchema.index({ assigned_to: 1, status: 1 });
IncidentSchema.index({ 'affected_endpoints.hostname': 1, created_at: -1 });
IncidentSchema.index({ title: 'text', description: 'text' });

export const Incident =
  (mongoose.models.Incident as mongoose.Model<IIncident>) ||
  mongoose.model<IIncident>('Incident', IncidentSchema);
