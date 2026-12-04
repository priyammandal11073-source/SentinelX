import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export type LoginActivityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILURE'
  | 'MFA_CHALLENGE'
  | 'MFA_SUCCESS'
  | 'MFA_FAILURE'
  | 'RECOVERY_CODE_USED'
  | 'PASSKEY_SUCCESS'
  | 'PASSKEY_FAILURE'
  | 'OAUTH_SUCCESS'
  | 'ACCOUNT_LOCKED'
  | 'RATE_LIMITED'
  | 'LOGOUT'
  | 'SESSION_REVOKED';

export interface ILoginActivity extends Document {
  _id: Types.ObjectId;
  user_id?: Types.ObjectId | null;
  username: string;
  email?: string;
  event_type: LoginActivityEventType;
  status: 'SUCCESS' | 'FAILURE' | 'CHALLENGE';
  auth_method: 'password' | 'totp' | 'recovery_code' | 'passkey' | 'oauth' | 'system';
  ip_address: string;
  user_agent: string;
  browser: string;
  os: string;
  device_name: string;
  is_new_device: boolean;
  failure_reason?: string;
  session_family_id?: string;
  created_at: Date;
}

const LoginActivitySchema = new Schema<ILoginActivity>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      trim: true,
    },
    event_type: {
      type: String,
      required: true,
      enum: [
        'LOGIN_SUCCESS',
        'LOGIN_FAILURE',
        'MFA_CHALLENGE',
        'MFA_SUCCESS',
        'MFA_FAILURE',
        'RECOVERY_CODE_USED',
        'PASSKEY_SUCCESS',
        'PASSKEY_FAILURE',
        'OAUTH_SUCCESS',
        'ACCOUNT_LOCKED',
        'RATE_LIMITED',
        'LOGOUT',
        'SESSION_REVOKED',
      ],
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['SUCCESS', 'FAILURE', 'CHALLENGE'],
      index: true,
    },
    auth_method: {
      type: String,
      required: true,
      enum: ['password', 'totp', 'recovery_code', 'passkey', 'oauth', 'system'],
      default: 'password',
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
    browser: {
      type: String,
      default: 'Unknown Browser',
    },
    os: {
      type: String,
      default: 'Unknown OS',
    },
    device_name: {
      type: String,
      default: 'Unknown Device',
    },
    is_new_device: {
      type: Boolean,
      default: false,
    },
    failure_reason: {
      type: String,
      default: null,
    },
    session_family_id: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'login_activities',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

LoginActivitySchema.index({ user_id: 1, created_at: -1 });
LoginActivitySchema.index({ created_at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 }); // 90d retention

export const LoginActivity =
  (mongoose.models.LoginActivity as mongoose.Model<ILoginActivity>) ||
  mongoose.model<ILoginActivity>('LoginActivity', LoginActivitySchema);
