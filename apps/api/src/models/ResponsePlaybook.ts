import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type PlaybookCategory =
  | 'CONTAINMENT'
  | 'INVESTIGATION'
  | 'REMEDIATION'
  | 'NOTIFICATION'
  | 'INCIDENT_TRIAGE'
  | 'CUSTOM';

export type PlaybookSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';

export type PlaybookTriggerType = 'MANUAL' | 'ALERT_TRIGGERED' | 'INCIDENT_DECLARED';

export const ALLOWLISTED_ACTION_TYPES = [
  'REVOKE_AGENT_CREDENTIAL',
  'MARK_ENDPOINT_INVESTIGATING',
  'REQUEST_ENDPOINT_TELEMETRY',
  'CREATE_INCIDENT_FROM_ALERT',
  'UPDATE_INCIDENT',
  'NOTIFY_ANALYSTS',
  'ISOLATE_ENDPOINT',
] as const;

export type PlaybookActionType = (typeof ALLOWLISTED_ACTION_TYPES)[number];

export const SENSITIVE_ACTION_TYPES: PlaybookActionType[] = [
  'REVOKE_AGENT_CREDENTIAL',
  'ISOLATE_ENDPOINT',
];

export interface IPlaybookAction {
  action_id: string;
  order: number;
  action_type: PlaybookActionType;
  name: string;
  description?: string;
  params?: Record<string, any>;
  requires_approval: boolean;
}

export interface IPlaybookVersionSnapshot {
  version: number;
  snapshot: Record<string, any>;
  changed_by: string;
  changed_at: Date;
  change_summary?: string;
}

export interface IResponsePlaybook extends Document {
  _id: Types.ObjectId;
  playbook_id: string;
  name: string;
  description: string;
  category: PlaybookCategory;
  severity: PlaybookSeverity;
  enabled: boolean;
  version: number;
  trigger_type: PlaybookTriggerType;
  trigger_conditions?: {
    min_severity?: string;
    rule_ids?: string[];
    alert_title_match?: string;
    match_all_endpoints?: boolean;
  };
  actions: IPlaybookAction[];
  is_sensitive: boolean;
  version_history: IPlaybookVersionSnapshot[];
  created_by: string;
  updated_by: string;
  created_at: Date;
  updated_at: Date;
}

const PlaybookActionSchema = new Schema<IPlaybookAction>(
  {
    action_id: { type: String, required: true, trim: true },
    order: { type: Number, required: true, min: 1 },
    action_type: {
      type: String,
      required: true,
      enum: ALLOWLISTED_ACTION_TYPES,
      trim: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    params: { type: Schema.Types.Mixed, default: {} },
    requires_approval: { type: Boolean, default: false },
  },
  { _id: false }
);

const PlaybookVersionSnapshotSchema = new Schema<IPlaybookVersionSnapshot>(
  {
    version: { type: Number, required: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
    changed_by: { type: String, required: true },
    changed_at: { type: Date, default: Date.now },
    change_summary: { type: String },
  },
  { _id: false }
);

const ResponsePlaybookSchema = new Schema<IResponsePlaybook>(
  {
    playbook_id: {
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
      maxlength: 256,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    category: {
      type: String,
      required: true,
      enum: [
        'CONTAINMENT',
        'INVESTIGATION',
        'REMEDIATION',
        'NOTIFICATION',
        'INCIDENT_TRIAGE',
        'CUSTOM',
      ],
      default: 'INVESTIGATION',
      index: true,
    },
    severity: {
      type: String,
      required: true,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'],
      default: 'MEDIUM',
      index: true,
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    trigger_type: {
      type: String,
      required: true,
      enum: ['MANUAL', 'ALERT_TRIGGERED', 'INCIDENT_DECLARED'],
      default: 'MANUAL',
      index: true,
    },
    trigger_conditions: {
      min_severity: { type: String },
      rule_ids: { type: [String], default: [] },
      alert_title_match: { type: String },
      match_all_endpoints: { type: Boolean, default: false },
    },
    actions: {
      type: [PlaybookActionSchema],
      required: true,
      validate: [
        (val: IPlaybookAction[]) => Array.isArray(val) && val.length > 0,
        'At least one action is required in a playbook',
      ],
    },
    is_sensitive: {
      type: Boolean,
      default: false,
      index: true,
    },
    version_history: {
      type: [PlaybookVersionSnapshotSchema],
      default: [],
    },
    created_by: {
      type: String,
      required: true,
      trim: true,
    },
    updated_by: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

ResponsePlaybookSchema.pre<IResponsePlaybook>('save', function (next) {
  // Automatically determine sensitivity based on actions
  this.is_sensitive = this.actions.some(
    (act) => act.requires_approval || SENSITIVE_ACTION_TYPES.includes(act.action_type)
  );
  next();
});

export const ResponsePlaybook: Model<IResponsePlaybook> =
  (mongoose.models.ResponsePlaybook as Model<IResponsePlaybook>) ||
  mongoose.model<IResponsePlaybook>('ResponsePlaybook', ResponsePlaybookSchema);
