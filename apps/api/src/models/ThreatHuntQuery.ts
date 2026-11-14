import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IHuntCondition {
  field: string;
  operator:
    | 'eq'
    | 'neq'
    | 'contains'
    | 'startswith'
    | 'endswith'
    | 'in'
    | 'not_in'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'exists';
  value: any;
}

export interface IStructuredHuntQuery {
  group_operator: 'AND' | 'OR';
  conditions: IHuntCondition[];
  time_range?: string;
  custom_start?: string;
  custom_end?: string;
}

export interface IThreatHuntQuery extends Document {
  _id: Types.ObjectId;
  name: string;
  description?: string;
  query: IStructuredHuntQuery;
  owner: string;
  is_shared: boolean;
  tags: string[];
  created_at: Date;
  updated_at: Date;
}

const HuntConditionSchema = new Schema<IHuntCondition>(
  {
    field: { type: String, required: true, trim: true },
    operator: {
      type: String,
      required: true,
      enum: [
        'eq',
        'neq',
        'contains',
        'startswith',
        'endswith',
        'in',
        'not_in',
        'gt',
        'gte',
        'lt',
        'lte',
        'exists',
      ],
    },
    value: { type: Schema.Types.Mixed, required: false },
  },
  { _id: false }
);

const StructuredHuntQuerySchema = new Schema<IStructuredHuntQuery>(
  {
    group_operator: { type: String, enum: ['AND', 'OR'], default: 'AND' },
    conditions: { type: [HuntConditionSchema], default: [] },
    time_range: { type: String, default: '24h' },
    custom_start: { type: String },
    custom_end: { type: String },
  },
  { _id: false }
);

const ThreatHuntQuerySchema = new Schema<IThreatHuntQuery>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    query: {
      type: StructuredHuntQuerySchema,
      required: true,
    },
    owner: {
      type: String,
      required: true,
      index: true,
    },
    is_shared: {
      type: Boolean,
      default: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
  },
  {
    collection: 'threat_hunt_queries',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

ThreatHuntQuerySchema.index({ owner: 1, is_shared: 1 });

export const ThreatHuntQuery: Model<IThreatHuntQuery> =
  (mongoose.models.ThreatHuntQuery as Model<IThreatHuntQuery>) ||
  mongoose.model<IThreatHuntQuery>('ThreatHuntQuery', ThreatHuntQuerySchema);
