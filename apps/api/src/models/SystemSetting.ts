import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export interface ISystemSetting extends Document {
  _id: Types.ObjectId;
  key: string;
  value: unknown;
  category: 'RETENTION' | 'AGENT' | 'INGESTION' | 'DETECTION' | 'NOTIFICATION';
  description: string;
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
    category: {
      type: String,
      enum: ['RETENTION', 'AGENT', 'INGESTION', 'DETECTION', 'NOTIFICATION'],
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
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

