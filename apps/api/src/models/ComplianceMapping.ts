import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export const COMPLIANCE_FRAMEWORKS = ['NIST_CSF', 'CIS_CONTROLS', 'ISO_27001'] as const;
export type ComplianceFramework = (typeof COMPLIANCE_FRAMEWORKS)[number];

export const COVERAGE_STATUSES = ['IMPLEMENTED', 'PARTIAL', 'UNSUPPORTED'] as const;
export type CoverageStatus = (typeof COVERAGE_STATUSES)[number];

export const COMPLIANCE_DISCLAIMER =
  'SentinelX Compliance Mappings and Evidence Summaries are provided solely as informational technical reference aids and do not constitute legal advice, official compliance certification, or third-party audit approval.';

export interface IComplianceMapping extends Document {
  _id: Types.ObjectId;
  framework: ComplianceFramework;
  control_id: string;
  control_title: string;
  description: string;
  category: string;
  coverage_status: CoverageStatus;
  rationale: string;
  mapped_modules: string[];
  linked_rule_ids: string[];
  evidence_sources: string[];
  last_reviewed_by?: string;
  last_reviewed_at?: Date;
  is_baseline: boolean;
  created_at: Date;
  updated_at: Date;
}

const ComplianceMappingSchema = new Schema<IComplianceMapping>(
  {
    framework: {
      type: String,
      required: true,
      enum: COMPLIANCE_FRAMEWORKS,
      index: true,
    },
    control_id: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    control_title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    coverage_status: {
      type: String,
      required: true,
      enum: COVERAGE_STATUSES,
      default: 'IMPLEMENTED',
      index: true,
    },
    rationale: {
      type: String,
      required: true,
      trim: true,
    },
    mapped_modules: {
      type: [String],
      default: [],
    },
    linked_rule_ids: {
      type: [String],
      default: [],
    },
    evidence_sources: {
      type: [String],
      default: [],
    },
    last_reviewed_by: {
      type: String,
      trim: true,
    },
    last_reviewed_at: {
      type: Date,
    },
    is_baseline: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

ComplianceMappingSchema.index({ framework: 1, control_id: 1 }, { unique: true });
ComplianceMappingSchema.index({ framework: 1, coverage_status: 1 });

export const ComplianceMapping: Model<IComplianceMapping> =
  mongoose.models.ComplianceMapping ||
  mongoose.model<IComplianceMapping>('ComplianceMapping', ComplianceMappingSchema);
