import mongoose, { Document, Schema, Types } from 'mongoose';
import './Endpoint.js';
import './User.js';

export type AgentStatus = 'ONLINE' | 'OFFLINE' | 'DEGRADED' | 'DISABLED' | 'REVOKED';

export interface IAgentAuth {
  api_key_hash: string;
  key_prefix: string;
  enrolled_at: Date;
  enrolled_by?: Types.ObjectId | null;
  revoked_at?: Date | null;
  revoked_by?: Types.ObjectId | null;
}

export interface IAgentHealth {
  cpu_usage_pct: number;
  ram_usage_mb: number;
  spool_queue_depth: number;
  total_events_sent: number;
  total_batches_sent: number;
  last_batch_time?: Date | null;
}

export interface IAgent extends Document {
  agent_id: string;
  endpoint_id: Types.ObjectId;
  version: string;
  status: AgentStatus;
  auth: IAgentAuth;
  health: IAgentHealth;
  last_heartbeat_at: Date;
  created_at: Date;
  updated_at: Date;
}

const AgentAuthSchema = new Schema<IAgentAuth>(
  {
    api_key_hash: {
      type: String,
      required: true,
      minlength: 64,
      maxlength: 64,
    },
    key_prefix: {
      type: String,
      required: true,
      index: true,
    },
    enrolled_at: {
      type: Date,
      default: Date.now,
      required: true,
    },
    enrolled_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revoked_at: {
      type: Date,
      default: null,
    },
    revoked_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { _id: false }
);

const AgentHealthSchema = new Schema<IAgentHealth>(
  {
    cpu_usage_pct: { type: Number, default: 0 },
    ram_usage_mb: { type: Number, default: 0 },
    spool_queue_depth: { type: Number, default: 0 },
    total_events_sent: { type: Number, default: 0 },
    total_batches_sent: { type: Number, default: 0 },
    last_batch_time: { type: Date, default: null },
  },
  { _id: false }
);

const AgentSchema = new Schema<IAgent>(
  {
    agent_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
      validate: {
        validator: (v: string) => v.startsWith('agt_'),
        message: 'agent_id must start with "agt_"',
      },
    },
    endpoint_id: {
      type: Schema.Types.ObjectId,
      ref: 'Endpoint',
      required: true,
      index: true,
    },
    version: {
      type: String,
      default: '1.0.0',
      required: true,
    },
    status: {
      type: String,
      enum: ['ONLINE', 'OFFLINE', 'DEGRADED', 'DISABLED', 'REVOKED'],
      default: 'ONLINE',
      required: true,
    },
    auth: {
      type: AgentAuthSchema,
      required: true,
    },
    health: {
      type: AgentHealthSchema,
      default: () => ({
        cpu_usage_pct: 0,
        ram_usage_mb: 0,
        spool_queue_depth: 0,
        total_events_sent: 0,
        total_batches_sent: 0,
        last_batch_time: null,
      }),
      required: true,
    },
    last_heartbeat_at: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound index for offline monitor and health evaluations
AgentSchema.index({ status: 1, last_heartbeat_at: -1 });

export const Agent =
  (mongoose.models.Agent as mongoose.Model<IAgent>) ||
  mongoose.model<IAgent>('Agent', AgentSchema, 'agents');

