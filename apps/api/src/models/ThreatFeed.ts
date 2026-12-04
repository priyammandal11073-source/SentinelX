import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type FeedFormat = 'csv' | 'json' | 'stix';
export type FeedSourceType = 'file_upload' | 'local_paste' | 'optional_url';
export type FeedStatus = 'active' | 'disabled';

export interface IImportHistoryRecord {
  timestamp: Date;
  importedBy: string;
  added: number;
  updated: number;
  skipped: number;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  errorMessage?: string;
}

export interface IThreatFeed extends Document {
  _id: Types.ObjectId;
  name: string;
  description: string;
  format: FeedFormat;
  sourceType: FeedSourceType;
  status: FeedStatus;
  lastImportedAt?: Date;
  totalIndicators: number;
  lastImportStats: {
    added: number;
    updated: number;
    skipped: number;
    errors: number;
  };
  importHistory: IImportHistoryRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const ImportHistoryRecordSchema = new Schema<IImportHistoryRecord>(
  {
    timestamp: { type: Date, default: Date.now },
    importedBy: { type: String, required: true, trim: true },
    added: { type: Number, default: 0 },
    updated: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['SUCCESS', 'PARTIAL', 'FAILED'],
      default: 'SUCCESS',
    },
    errorMessage: { type: String, default: undefined },
  },
  { _id: false }
);

const ThreatFeedSchema = new Schema<IThreatFeed>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    format: {
      type: String,
      enum: ['csv', 'json', 'stix'],
      required: true,
      default: 'json',
    },
    sourceType: {
      type: String,
      enum: ['file_upload', 'local_paste', 'optional_url'],
      required: true,
      default: 'local_paste',
    },
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active',
      index: true,
    },
    lastImportedAt: {
      type: Date,
      default: null,
    },
    totalIndicators: {
      type: Number,
      default: 0,
    },
    lastImportStats: {
      added: { type: Number, default: 0 },
      updated: { type: Number, default: 0 },
      skipped: { type: Number, default: 0 },
      errors: { type: Number, default: 0 },
    },
    importHistory: {
      type: [ImportHistoryRecordSchema],
      default: [],
    },
  },
  {
    collection: 'threat_feeds',
    timestamps: true,
  }
);

export const ThreatFeed: Model<IThreatFeed> =
  (mongoose.models.ThreatFeed as Model<IThreatFeed>) ||
  mongoose.model<IThreatFeed>('ThreatFeed', ThreatFeedSchema);
