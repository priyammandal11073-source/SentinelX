import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { IndicatorType, IndicatorSeverity, IndicatorClassification } from './ThreatIndicator.js';

export interface IThreatIntelMatchLog extends Document {
  _id: Types.ObjectId;
  indicator_id: Types.ObjectId;
  indicator_value: string;
  indicator_type: IndicatorType;
  classification: IndicatorClassification;
  severity: IndicatorSeverity;
  confidence: number;
  target_type: 'event' | 'alert';
  target_id: string; // event_uuid or alert_id
  matched_observable: string;
  source: string;
  tags: string[];
  endpoint_hostname?: string;
  matched_at: Date;
  created_at: Date;
}

const ThreatIntelMatchLogSchema = new Schema<IThreatIntelMatchLog>(
  {
    indicator_id: {
      type: Schema.Types.ObjectId,
      ref: 'ThreatIndicator',
      required: true,
      index: true,
    },
    indicator_value: {
      type: String,
      required: true,
      index: true,
    },
    indicator_type: {
      type: String,
      required: true,
      index: true,
    },
    classification: {
      type: String,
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
    target_type: {
      type: String,
      enum: ['event', 'alert'],
      required: true,
      index: true,
    },
    target_id: {
      type: String,
      required: true,
      index: true,
    },
    matched_observable: {
      type: String,
      required: true,
    },
    source: {
      type: String,
      default: 'manual',
    },
    tags: {
      type: [String],
      default: [],
    },
    endpoint_hostname: {
      type: String,
      default: null,
    },
    matched_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'threat_intel_match_logs',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

ThreatIntelMatchLogSchema.index({ matched_at: -1 });
ThreatIntelMatchLogSchema.index({ target_type: 1, target_id: 1 });
ThreatIntelMatchLogSchema.index({ indicator_type: 1, severity: 1 });

export const ThreatIntelMatchLog: Model<IThreatIntelMatchLog> =
  (mongoose.models.ThreatIntelMatchLog as Model<IThreatIntelMatchLog>) ||
  mongoose.model<IThreatIntelMatchLog>('ThreatIntelMatchLog', ThreatIntelMatchLogSchema);
