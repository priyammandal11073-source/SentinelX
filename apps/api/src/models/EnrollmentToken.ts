import mongoose, { Document, Schema, Types } from 'mongoose';
import './User.js';
import './Agent.js';
import './Endpoint.js';

export interface IEnrollmentToken extends Document {
  token_hash: string;
  token_prefix: string;
  created_by: Types.ObjectId;
  description?: string;
  expires_at: Date;
  is_used: boolean;
  used_at?: Date | null;
  used_by_agent_id?: Types.ObjectId | null;
  used_by_endpoint_id?: Types.ObjectId | null;
  created_at: Date;
  updated_at: Date;
}

const EnrollmentTokenSchema = new Schema<IEnrollmentToken>(
  {
    token_hash: {
      type: String,
      required: true,
      unique: true,
      minlength: 64,
      maxlength: 64,
      index: true,
    },
    token_prefix: {
      type: String,
      default: 'set_',
      required: true,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 255,
      default: '',
    },
    expires_at: {
      type: Date,
      required: true,
      index: true,
    },
    is_used: {
      type: Boolean,
      default: false,
      required: true,
      index: true,
    },
    used_at: {
      type: Date,
      default: null,
    },
    used_by_agent_id: {
      type: Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
    },
    used_by_endpoint_id: {
      type: Schema.Types.ObjectId,
      ref: 'Endpoint',
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound index for active token lookups
EnrollmentTokenSchema.index({ is_used: 1, expires_at: 1 });

export const EnrollmentToken =
  (mongoose.models.EnrollmentToken as mongoose.Model<IEnrollmentToken>) ||
  mongoose.model<IEnrollmentToken>(
    'EnrollmentToken',
    EnrollmentTokenSchema,
    'enrollment_tokens'
  );

