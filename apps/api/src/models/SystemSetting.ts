import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export type SettingCategory =
  | 'GENERAL'
  | 'SECURITY'
  | 'AGENT'
  | 'INGESTION'
  | 'DETECTION'
  | 'NOTIFICATION'
  | 'RETENTION';

export type SettingValueType = 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON';

export interface ISystemSetting extends Document {
  _id: Types.ObjectId;
  key: string;
  value: unknown;
  value_type: SettingValueType;
  category: SettingCategory;
  description: string;
  is_sensitive: boolean;
  updated_by?: Types.ObjectId | null;
  updated_at: Date;
}

const SystemSettingSchema = new Schema<ISystemSetting>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    value_type: {
      type: String,
      enum: ['STRING', 'NUMBER', 'BOOLEAN', 'JSON'],
      default: 'STRING',
      required: true,
    },
    category: {
      type: String,
      enum: ['GENERAL', 'SECURITY', 'AGENT', 'INGESTION', 'DETECTION', 'NOTIFICATION', 'RETENTION'],
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    is_sensitive: {
      type: Boolean,
      default: false,
    },
    updated_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'system_settings',
    timestamps: { createdAt: false, updatedAt: 'updated_at' },
  }
);

export const SystemSetting =
  (mongoose.models.SystemSetting as mongoose.Model<ISystemSetting>) ||
  mongoose.model<ISystemSetting>('SystemSetting', SystemSettingSchema);

