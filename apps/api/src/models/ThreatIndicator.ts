import mongoose, { Document, Model, Schema, Types } from 'mongoose';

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

export interface IIocNote {
  author: string;
  content: string;
  createdAt: Date;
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
  matchedAt: Date;
}

export interface IThreatIndicator extends Document {
  _id: Types.ObjectId;
  type: IndicatorType;
  value: string;
  normalizedValue: string;
  classification: IndicatorClassification;
  severity: IndicatorSeverity;
  confidence: number;
  status: IndicatorStatus;
  source: string;
  feedId?: Types.ObjectId;
  mitreTechniques: string[];
  tags: string[];
  notes: IIocNote[];
  firstSeen: Date;
  lastSeen: Date;
  expiresAt?: Date;
  matchCount: number;
  lastMatchedAt?: Date;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const IocNoteSchema = new Schema<IIocNote>(
  {
    author: { type: String, required: true, trim: true },
    content: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ThreatIndicatorSchema = new Schema<IThreatIndicator>(
  {
    type: {
      type: String,
      enum: ['ipv4', 'ipv6', 'domain', 'url', 'md5', 'sha1', 'sha256', 'filename'],
      required: true,
      index: true,
    },
    value: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedValue: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    classification: {
      type: String,
      enum: ['malware', 'c2', 'phishing', 'scanner', 'ransomware', 'suspicious', 'other'],
      default: 'suspicious',
      index: true,
    },
    severity: {
      type: String,
      enum: ['critical', 'high', 'medium', 'low', 'info'],
      default: 'medium',
      index: true,
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      default: 75,
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'revoked', 'false_positive'],
      default: 'active',
      index: true,
    },
    source: {
      type: String,
      required: true,
      default: 'manual',
      trim: true,
      index: true,
    },
    feedId: {
      type: Schema.Types.ObjectId,
      ref: 'ThreatFeed',
      default: null,
      index: true,
    },
    mitreTechniques: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    notes: {
      type: [IocNoteSchema],
      default: [],
    },
    firstSeen: {
      type: Date,
      default: Date.now,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    matchCount: {
      type: Number,
      default: 0,
      min: 0,
      index: true,
    },
    lastMatchedAt: {
      type: Date,
      default: null,
      index: true,
    },
    createdBy: {
      type: String,
      required: true,
      default: 'system',
    },
    updatedBy: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'threat_indicators',
    timestamps: true,
  }
);

// Compound unique index on indicator type + normalized value
ThreatIndicatorSchema.index({ type: 1, normalizedValue: 1 }, { unique: true });
ThreatIndicatorSchema.index({ status: 1, severity: 1 });
ThreatIndicatorSchema.index({ createdAt: -1 });

export const ThreatIndicator: Model<IThreatIndicator> =
  (mongoose.models.ThreatIndicator as Model<IThreatIndicator>) ||
  mongoose.model<IThreatIndicator>('ThreatIndicator', ThreatIndicatorSchema);
