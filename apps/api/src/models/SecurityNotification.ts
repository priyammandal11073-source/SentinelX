import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export type SecurityNotificationType =
  | 'NEW_DEVICE_LOGIN'
  | 'UNUSUAL_LOGIN_ATTEMPT'
  | 'REPEATED_FAILED_AUTH'
  | 'MFA_ENABLED'
  | 'MFA_DISABLED'
  | 'RECOVERY_CODES_REGENERATED'
  | 'RECOVERY_CODE_USED'
  | 'PASSKEY_REGISTERED'
  | 'PASSKEY_REVOKED'
  | 'PASSWORD_CHANGED'
  | 'SESSION_REVOKED'
  | 'TOKEN_REUSE_DETECTED'
  | 'PASSWORD_RECOVERY_REQUESTED';

export interface ISecurityNotification extends Document {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  event_type: SecurityNotificationType;
  severity: 'critical' | 'high' | 'warning' | 'info';
  title: string;
  description: string;
  ip_address?: string;
  device?: string;
  browser?: string;
  read: boolean;
  read_at?: Date | null;
  created_at: Date;
}

const SecurityNotificationSchema = new Schema<ISecurityNotification>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event_type: {
      type: String,
      required: true,
      enum: [
        'NEW_DEVICE_LOGIN',
        'UNUSUAL_LOGIN_ATTEMPT',
        'REPEATED_FAILED_AUTH',
        'MFA_ENABLED',
        'MFA_DISABLED',
        'RECOVERY_CODES_REGENERATED',
        'RECOVERY_CODE_USED',
        'PASSKEY_REGISTERED',
        'PASSKEY_REVOKED',
        'PASSWORD_CHANGED',
        'SESSION_REVOKED',
        'TOKEN_REUSE_DETECTED',
        'PASSWORD_RECOVERY_REQUESTED',
      ],
    },
    severity: {
      type: String,
      required: true,
      enum: ['critical', 'high', 'warning', 'info'],
      default: 'warning',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    ip_address: {
      type: String,
      default: null,
    },
    device: {
      type: String,
      default: null,
    },
    browser: {
      type: String,
      default: null,
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    read_at: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'security_notifications',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

SecurityNotificationSchema.index({ user_id: 1, created_at: -1 });
SecurityNotificationSchema.index({ created_at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const SecurityNotification =
  (mongoose.models.SecurityNotification as mongoose.Model<ISecurityNotification>) ||
  mongoose.model<ISecurityNotification>('SecurityNotification', SecurityNotificationSchema);
