import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { PlaybookActionType } from './ResponsePlaybook.js';

export type ExecutionStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'EXPIRED';

export type ActionExecutionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'UNSUPPORTED'
  | 'SKIPPED';

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'NOT_REQUIRED';

export interface IActionResult {
  action_id: string;
  order: number;
  action_type: PlaybookActionType | string;
  name?: string;
  duration_ms?: number;
  status: ActionExecutionStatus;
  started_at?: Date;
  completed_at?: Date;
  output?: Record<string, any>;
  error?: string;
}

export interface IExecutionTarget {
  type?: 'ENDPOINT' | 'ALERT' | 'INCIDENT';
  id?: string;
  endpoint_id?: string;
  hostname?: string;
  ip?: string;
  title?: string;
  alert_id?: string;
  incident_id?: string;
}

export interface IExecutionActor {
  user_id: string;
  username: string;
  role: string;
}

export interface IPlaybookExecution extends Document {
  _id: Types.ObjectId;
  execution_id: string;
  playbook_id: string;
  playbook_name: string;
  playbook_version: number;
  playbook_snapshot: Record<string, any>;
  idempotency_key?: string;
  trigger_source: 'MANUAL' | 'ALERT' | 'INCIDENT' | 'DETECTION_RULE';
  status: ExecutionStatus;
  target: IExecutionTarget;
  execution_reason: string;
  requested_by: IExecutionActor;
  requested_at: Date;
  approval: {
    required: boolean;
    status: ApprovalStatus;
    approver?: IExecutionActor;
    decided_at?: Date;
    rationale?: string;
    expires_at?: Date;
  };
  cancellation?: {
    cancelled_by?: string;
    cancelled_at?: Date;
    reason?: string;
  };
  started_at?: Date;
  completed_at?: Date;
  actions_results: IActionResult[];
  error_summary?: string;
  created_at: Date;
  updated_at: Date;
}

const ActionResultSchema = new Schema<IActionResult>(
  {
    action_id: { type: String, required: true },
    order: { type: Number, required: true },
    action_type: { type: String, required: true },
    name: { type: String },
    duration_ms: { type: Number },
    status: {
      type: String,
      required: true,
      enum: ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'UNSUPPORTED', 'SKIPPED'],
      default: 'PENDING',
    },
    started_at: { type: Date },
    completed_at: { type: Date },
    output: { type: Schema.Types.Mixed },
    error: { type: String },
  },
  { _id: false }
);

const PlaybookExecutionSchema = new Schema<IPlaybookExecution>(
  {
    execution_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    playbook_id: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    playbook_name: {
      type: String,
      required: true,
      trim: true,
    },
    playbook_version: {
      type: Number,
      required: true,
    },
    playbook_snapshot: {
      type: Schema.Types.Mixed,
      required: true,
    },
    idempotency_key: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    trigger_source: {
      type: String,
      required: true,
      enum: ['MANUAL', 'ALERT', 'INCIDENT', 'DETECTION_RULE'],
      default: 'MANUAL',
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: [
        'PENDING_APPROVAL',
        'APPROVED',
        'RUNNING',
        'COMPLETED',
        'FAILED',
        'CANCELLED',
        'REJECTED',
        'EXPIRED',
      ],
      default: 'RUNNING',
      index: true,
    },
    target: {
      type: { type: String, enum: ['ENDPOINT', 'ALERT', 'INCIDENT'] },
      id: { type: String, trim: true, index: true },
      endpoint_id: { type: String, trim: true, index: true },
      hostname: { type: String, trim: true },
      ip: { type: String, trim: true },
      title: { type: String, trim: true },
      alert_id: { type: String, trim: true, index: true },
      incident_id: { type: String, trim: true, index: true },
    },
    execution_reason: {
      type: String,
      required: true,
      trim: true,
    },
    requested_by: {
      user_id: { type: String, required: true },
      username: { type: String, required: true },
      role: { type: String, required: true },
    },
    requested_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
    approval: {
      required: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'NOT_REQUIRED'],
        default: 'NOT_REQUIRED',
      },
      approver: {
        user_id: { type: String },
        username: { type: String },
        role: { type: String },
      },
      decided_at: { type: Date },
      rationale: { type: String },
      expires_at: { type: Date },
    },
    cancellation: {
      cancelled_by: { type: String },
      cancelled_at: { type: Date },
      reason: { type: String },
    },
    started_at: { type: Date },
    completed_at: { type: Date },
    actions_results: {
      type: [ActionResultSchema],
      default: [],
    },
    error_summary: { type: String },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

PlaybookExecutionSchema.index({ playbook_id: 1, created_at: -1 });
PlaybookExecutionSchema.index({ status: 1, 'approval.status': 1 });

export const PlaybookExecution: Model<IPlaybookExecution> =
  (mongoose.models.PlaybookExecution as Model<IPlaybookExecution>) ||
  mongoose.model<IPlaybookExecution>('PlaybookExecution', PlaybookExecutionSchema);
