import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export type AuthSessionMethod = 'password' | 'passkey' | 'oauth' | 'mfa_totp' | 'mfa_recovery';

export interface IRefreshToken extends Document {
  _id: Types.ObjectId;
  token_hash: string;
  user_id: Types.ObjectId;
  family_id: string;
  is_revoked: boolean;
  remember_me: boolean;
  auth_method: AuthSessionMethod;
  device_name: string;
  browser: string;
  os: string;
  last_used_at: Date;
  revoked_at?: Date | null;
  revoked_reason?: string | null;
  expires_at: Date;
  created_at: Date;
  created_by_ip: string;
  user_agent: string;
}

const RefreshTokenSchema = new Schema<IRefreshToken>(
  {
    token_hash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    family_id: {
      type: String,
      required: true,
      index: true,
    },
    is_revoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    remember_me: {
      type: Boolean,
      default: true,
    },
    auth_method: {
      type: String,
      enum: ['password', 'passkey', 'oauth', 'mfa_totp', 'mfa_recovery'],
      default: 'password',
    },
    device_name: {
      type: String,
      default: 'Unknown Device',
    },
    browser: {
      type: String,
      default: 'Unknown Browser',
    },
    os: {
      type: String,
      default: 'Unknown OS',
    },
    last_used_at: {
      type: Date,
      default: Date.now,
    },
    revoked_at: {
      type: Date,
      default: null,
    },
    revoked_reason: {
      type: String,
      default: null,
    },
    expires_at: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB native TTL index automatically purges expired tokens
    },
    created_by_ip: {
      type: String,
      required: true,
      default: '127.0.0.1',
    },
    user_agent: {
      type: String,
      default: 'Unknown',
    },
  },
  {
    collection: 'refresh_tokens',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

// Compound index for family lookup and bulk revocation
RefreshTokenSchema.index({ family_id: 1, is_revoked: 1 });
RefreshTokenSchema.index({ user_id: 1, is_revoked: 1, expires_at: 1 });

export const RefreshToken =
  (mongoose.models.RefreshToken as mongoose.Model<IRefreshToken>) ||
  mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);

