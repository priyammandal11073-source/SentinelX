import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export interface IAuditActor {
  user_id?: Types.ObjectId | null;
  username: string;
  role?: string;
  ip_address: string;
  user_agent?: string;
}

export interface IAuditTargetResource {
  collection_name: string;
  resource_id: string;
}

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  timestamp: Date;
  actor: IAuditActor;
  action: string;
  target_resource: IAuditTargetResource;
  status: 'SUCCESS' | 'FAILURE';
  change_delta?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
}

const AuditActorSchema = new Schema<IAuditActor>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    username: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      default: 'SYSTEM',
    },
    ip_address: {
      type: String,
      required: true,
      default: '127.0.0.1',
    },
    user_agent: {
      type: String,
      default: 'Unknown',
    },
  },
  { _id: false }
);

const AuditTargetResourceSchema = new Schema<IAuditTargetResource>(
  {
    collection_name: {
      type: String,
      required: true,
      trim: true,
    },
    resource_id: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const AuditLogSchema = new Schema<IAuditLog>(
  {
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    actor: {
      type: AuditActorSchema,
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    target_resource: {
      type: AuditTargetResourceSchema,
      required: true,
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILURE'],
      required: true,
    },
    change_delta: {
      type: Schema.Types.Mixed,
      default: null,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: null,
    },
  },
  {
    collection: 'audit_logs',
    timestamps: false,
  }
);

// Indexes defined in DATABASE_DESIGN.md
AuditLogSchema.index({ timestamp: -1, action: 1 });
AuditLogSchema.index({ 'actor.username': 1, timestamp: -1 });
AuditLogSchema.index({ 'target_resource.resource_id': 1 });

export const AuditLog =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) ||
  mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

