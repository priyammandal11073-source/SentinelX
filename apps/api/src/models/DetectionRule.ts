import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type RuleSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type RuleStatus = 'ENABLED' | 'DISABLED' | 'TESTING';
export type RuleType = 'SINGLE_EVENT' | 'THRESHOLD_WINDOW' | 'SEQUENCE' | 'CROSS_ENDPOINT' | 'MULTI_EVENT';

export interface IMitreTechnique {
  tactic: string;
  technique_id: string;
  technique_name: string;
}

export interface IDetectionLogic {
  query_conditions: Record<string, any>;
  exceptions?: Array<Record<string, any>>;
  window_seconds?: number;
  threshold_count?: number;
  group_by_fields?: string[];
  sequence_steps?: Array<Record<string, any>>;
}

export interface IRuleVersionSnapshot {
  version: number;
  detection_logic: IDetectionLogic;
  severity: RuleSeverity;
  confidence: number;
  status: RuleStatus;
  updated_at: Date;
  updated_by: string;
  change_summary?: string;
}

export interface IRuleExecutionStats {
  last_triggered_at?: Date;
  trigger_count: number;
  last_evaluated_at?: Date;
}

export interface IDetectionRule extends Document {
  _id: Types.ObjectId;
  rule_id: string;
  name: string;
  description: string;
  severity: RuleSeverity;
  status: RuleStatus;
  rule_type: RuleType;
  confidence: number;
  detection_logic: IDetectionLogic;
  mitre_techniques: IMitreTechnique[];
  suppression_window_sec: number;
  author: string;
  version: number;
  version_history?: IRuleVersionSnapshot[];
  execution_stats?: IRuleExecutionStats;
  created_at: Date;
  updated_at: Date;
}

const MitreTechniqueSchema = new Schema<IMitreTechnique>(
  {
    tactic: { type: String, required: true },
    technique_id: { type: String, required: true },
    technique_name: { type: String, required: true },
  },
  { _id: false }
);

const DetectionLogicSchema = new Schema<IDetectionLogic>(
  {
    query_conditions: { type: Schema.Types.Mixed, required: true, default: {} },
    exceptions: { type: [Schema.Types.Mixed], default: [] },
    window_seconds: { type: Number, min: 1, max: 86400, default: 60 },
    threshold_count: { type: Number, min: 1, default: 1 },
    group_by_fields: { type: [String], default: ['user.name', 'host.hostname'] },
    sequence_steps: { type: [Schema.Types.Mixed], default: undefined },
  },
  { _id: false }
);

const RuleVersionSnapshotSchema = new Schema<IRuleVersionSnapshot>(
  {
    version: { type: Number, required: true },
    detection_logic: { type: DetectionLogicSchema, required: true },
    severity: { type: String, required: true },
    confidence: { type: Number, required: true },
    status: { type: String, required: true },
    updated_at: { type: Date, default: Date.now },
    updated_by: { type: String, required: true },
    change_summary: { type: String },
  },
  { _id: false }
);

const DetectionRuleSchema = new Schema<IDetectionRule>(
  {
    rule_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'],
      required: true,
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['ENABLED', 'DISABLED', 'TESTING'],
      required: true,
      default: 'ENABLED',
      index: true,
    },
    rule_type: {
      type: String,
      enum: ['SINGLE_EVENT', 'THRESHOLD_WINDOW', 'SEQUENCE', 'CROSS_ENDPOINT', 'MULTI_EVENT'],
      required: true,
      default: 'SINGLE_EVENT',
    },
    confidence: {
      type: Number,
      min: 0,
      max: 100,
      default: 80,
    },
    detection_logic: {
      type: DetectionLogicSchema,
      required: true,
    },
    mitre_techniques: {
      type: [MitreTechniqueSchema],
      default: [],
    },
    suppression_window_sec: {
      type: Number,
      min: 0,
      max: 86400,
      default: 300,
    },
    author: {
      type: String,
      default: 'SentinelX Detection Engineering',
    },
    version: {
      type: Number,
      default: 1,
    },
    version_history: {
      type: [RuleVersionSnapshotSchema],
      default: [],
    },
    execution_stats: {
      last_triggered_at: { type: Date },
      trigger_count: { type: Number, default: 0 },
      last_evaluated_at: { type: Date },
    },
  },
  {
    collection: 'detection_rules',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound index for synchronization and query filtering
DetectionRuleSchema.index({ status: 1, severity: 1 });

export const DetectionRule: Model<IDetectionRule> =
  (mongoose.models.DetectionRule as Model<IDetectionRule>) ||
  mongoose.model<IDetectionRule>('DetectionRule', DetectionRuleSchema);
