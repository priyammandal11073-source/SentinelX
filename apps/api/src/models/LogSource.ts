import mongoose, { Document, Schema, Types } from 'mongoose';
import './Agent.js';

export interface ILogSourceFilterRules {
  included_event_ids: number[];
  excluded_event_ids: number[];
  max_batch_size: number;
  flush_interval_sec: number;
}

export interface ILogSource extends Document {
  source_id: string;
  name?: string;
  description?: string;
  agent_id: Types.ObjectId;
  provider: string;
  channel: string;
  os_type: 'windows' | 'linux';
  is_enabled: boolean;
  filter_rules: ILogSourceFilterRules;
  created_at: Date;
  updated_at: Date;
}

const FilterRulesSchema = new Schema<ILogSourceFilterRules>(
  {
    included_event_ids: {
      type: [Number],
      default: [4624, 4625, 4688, 4672, 7045],
    },
    excluded_event_ids: {
      type: [Number],
      default: [],
    },
    max_batch_size: {
      type: Number,
      default: 50,
      min: 1,
      max: 100,
    },
    flush_interval_sec: {
      type: Number,
      default: 5,
      min: 1,
      max: 60,
    },
  },
  { _id: false }
);

const LogSourceSchema = new Schema<ILogSource>(
  {
    source_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    agent_id: {
      type: Schema.Types.ObjectId,
      ref: 'Agent',
      required: true,
      index: true,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
    },
    channel: {
      type: String,
      required: true,
      trim: true,
    },
    os_type: {
      type: String,
      enum: ['windows', 'linux'],
      required: true,
    },
    is_enabled: {
      type: Boolean,
      default: true,
      required: true,
      index: true,
    },
    filter_rules: {
      type: FilterRulesSchema,
      default: () => ({
        included_event_ids: [4624, 4625, 4688, 4672, 7045],
        excluded_event_ids: [],
        max_batch_size: 50,
        flush_interval_sec: 5,
      }),
      required: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound unique index ensuring an agent has only one configuration per channel
LogSourceSchema.index({ agent_id: 1, channel: 1 }, { unique: true });

export const LogSource =
  (mongoose.models.LogSource as mongoose.Model<ILogSource>) ||
  mongoose.model<ILogSource>('LogSource', LogSourceSchema, 'log_sources');

