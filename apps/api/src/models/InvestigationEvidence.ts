import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type EvidenceType =
  | 'file'
  | 'memory_dump'
  | 'pcap'
  | 'log_snippet'
  | 'disk_image'
  | 'credential_artifact'
  | 'process_dump'
  | 'network_flow'
  | 'other';

export type EvidenceVerificationStatus = 'verified' | 'mismatch' | 'unverified';

export interface IVerificationHistoryItem {
  verified_at: Date;
  verified_by: string;
  computed_hash: string;
  expected_hash: string;
  status: 'verified' | 'mismatch';
  details?: string;
}

export interface IInvestigationEvidence extends Document {
  _id: Types.ObjectId;
  evidence_id: string;
  incident_id: Types.ObjectId;
  title: string;
  description?: string;
  evidence_type: EvidenceType;
  source_endpoint_id?: string;
  source_record_ref?: string;
  collected_at: Date;
  collected_by: string;
  file_name?: string;
  file_size: number;
  sha256_hash: string;
  storage_ref?: string;
  content_snapshot?: string;
  collection_notes?: string;
  verification_status: EvidenceVerificationStatus;
  verification_history: IVerificationHistoryItem[];
  created_at: Date;
  updated_at: Date;
}

const VerificationHistoryItemSchema = new Schema<IVerificationHistoryItem>(
  {
    verified_at: { type: Date, default: Date.now },
    verified_by: { type: String, required: true },
    computed_hash: { type: String, required: true },
    expected_hash: { type: String, required: true },
    status: { type: String, required: true, enum: ['verified', 'mismatch'] },
    details: { type: String },
  },
  { _id: false }
);

const InvestigationEvidenceSchema = new Schema<IInvestigationEvidence>(
  {
    evidence_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    incident_id: {
      type: Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 256,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2048,
    },
    evidence_type: {
      type: String,
      required: true,
      enum: [
        'file',
        'memory_dump',
        'pcap',
        'log_snippet',
        'disk_image',
        'credential_artifact',
        'process_dump',
        'network_flow',
        'other',
      ],
      default: 'file',
      index: true,
    },
    source_endpoint_id: {
      type: String,
      trim: true,
      index: true,
    },
    source_record_ref: {
      type: String,
      trim: true,
      index: true,
    },
    collected_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
    collected_by: {
      type: String,
      required: true,
      trim: true,
    },
    file_name: {
      type: String,
      trim: true,
    },
    file_size: {
      type: Number,
      default: 0,
    },
    sha256_hash: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    storage_ref: {
      type: String,
      trim: true,
    },
    content_snapshot: {
      type: String,
    },
    collection_notes: {
      type: String,
      trim: true,
    },
    verification_status: {
      type: String,
      enum: ['verified', 'mismatch', 'unverified'],
      default: 'unverified',
      index: true,
    },
    verification_history: {
      type: [VerificationHistoryItemSchema],
      default: [],
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

InvestigationEvidenceSchema.index({ incident_id: 1, created_at: -1 });

export const InvestigationEvidence: Model<IInvestigationEvidence> =
  (mongoose.models.InvestigationEvidence as Model<IInvestigationEvidence>) ||
  mongoose.model<IInvestigationEvidence>('InvestigationEvidence', InvestigationEvidenceSchema);
