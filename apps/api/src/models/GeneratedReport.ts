import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export const SUPPORTED_REPORT_TYPES = [
  'SOC_OVERVIEW',
  'ALERT_SUMMARY',
  'INCIDENT_REPORT',
  'ENDPOINT_HEALTH',
  'THREAT_INTELLIGENCE',
  'DETECTION_COVERAGE',
  'ANALYST_ACTIVITY',
  'AUDIT_REPORT',
] as const;

export type ReportType = (typeof SUPPORTED_REPORT_TYPES)[number];

export type ReportStatus = 'GENERATING' | 'COMPLETED' | 'FAILED';

export interface IReportExportItem {
  file_name: string;
  file_size: number;
  storage_token: string;
  sha256_hash: string;
  exported_at: Date;
}

export interface IReportParameters {
  time_window: '24h' | '7d' | '30d' | '90d' | 'custom';
  start_date: Date;
  end_date: Date;
  filters?: Record<string, any>;
}

export interface IReportActor {
  user_id?: string;
  username: string;
  role: string;
}

export interface IGeneratedReport extends Document {
  _id: Types.ObjectId;
  report_id: string;
  report_type: ReportType;
  title: string;
  description?: string;
  parameters: IReportParameters;
  summary_metrics: Record<string, any>;
  data_preview: Record<string, any>;
  generated_by: IReportActor;
  generated_at: Date;
  exports: {
    pdf?: IReportExportItem;
    csv?: IReportExportItem;
    json?: IReportExportItem;
  };
  status: ReportStatus;
  error_message?: string;
  is_archived: boolean;
  created_at: Date;
  updated_at: Date;
}

const ExportItemSchema = new Schema<IReportExportItem>(
  {
    file_name: { type: String, required: true },
    file_size: { type: Number, required: true },
    storage_token: { type: String, required: true },
    sha256_hash: { type: String, required: true },
    exported_at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const GeneratedReportSchema = new Schema<IGeneratedReport>(
  {
    report_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    report_type: {
      type: String,
      required: true,
      enum: SUPPORTED_REPORT_TYPES,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    parameters: {
      time_window: {
        type: String,
        required: true,
        enum: ['24h', '7d', '30d', '90d', 'custom'],
        default: '7d',
      },
      start_date: { type: Date, required: true },
      end_date: { type: Date, required: true },
      filters: { type: Schema.Types.Mixed, default: {} },
    },
    summary_metrics: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    data_preview: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    generated_by: {
      user_id: { type: String },
      username: { type: String, required: true },
      role: { type: String, required: true },
    },
    generated_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
    exports: {
      pdf: { type: ExportItemSchema },
      csv: { type: ExportItemSchema },
      json: { type: ExportItemSchema },
    },
    status: {
      type: String,
      required: true,
      enum: ['GENERATING', 'COMPLETED', 'FAILED'],
      default: 'COMPLETED',
      index: true,
    },
    error_message: { type: String },
    is_archived: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound indexes for searching and fast lookup
GeneratedReportSchema.index({ report_type: 1, created_at: -1 });
GeneratedReportSchema.index({ 'generated_by.username': 1, created_at: -1 });

export const GeneratedReport: Model<IGeneratedReport> =
  mongoose.models.GeneratedReport ||
  mongoose.model<IGeneratedReport>('GeneratedReport', GeneratedReportSchema);
