import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type FindingCategory =
  | 'initial_access'
  | 'execution'
  | 'persistence'
  | 'privilege_escalation'
  | 'defense_evasion'
  | 'credential_access'
  | 'discovery'
  | 'lateral_movement'
  | 'collection'
  | 'command_and_control'
  | 'exfiltration'
  | 'impact'
  | 'root_cause'
  | 'remediation'
  | 'other';

export type FindingConfidence = 'low' | 'medium' | 'high' | 'confirmed';

export type FindingVerificationStatus = 'draft' | 'under_review' | 'confirmed' | 'rejected';

export interface IInvestigationFinding extends Document {
  _id: Types.ObjectId;
  finding_id: string;
  incident_id: Types.ObjectId;
  title: string;
  description: string;
  category: FindingCategory;
  confidence: FindingConfidence;
  verification_status: FindingVerificationStatus;
  mitre_technique_id?: string;
  mitre_technique_name?: string;
  mitre_tactic?: string;
  supporting_evidence_ids: string[];
  related_alert_ids: string[];
  related_event_ids: string[];
  author: string;
  created_at: Date;
  updated_at: Date;
}

const InvestigationFindingSchema = new Schema<IInvestigationFinding>(
  {
    finding_id: {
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
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        'initial_access',
        'execution',
        'persistence',
        'privilege_escalation',
        'defense_evasion',
        'credential_access',
        'discovery',
        'lateral_movement',
        'collection',
        'command_and_control',
        'exfiltration',
        'impact',
        'root_cause',
        'remediation',
        'other',
      ],
      default: 'root_cause',
      index: true,
    },
    confidence: {
      type: String,
      required: true,
      enum: ['low', 'medium', 'high', 'confirmed'],
      default: 'medium',
      index: true,
    },
    verification_status: {
      type: String,
      required: true,
      enum: ['draft', 'under_review', 'confirmed', 'rejected'],
      default: 'draft',
      index: true,
    },
    mitre_technique_id: {
      type: String,
      trim: true,
    },
    mitre_technique_name: {
      type: String,
      trim: true,
    },
    mitre_tactic: {
      type: String,
      trim: true,
    },
    supporting_evidence_ids: {
      type: [String],
      default: [],
    },
    related_alert_ids: {
      type: [String],
      default: [],
    },
    related_event_ids: {
      type: [String],
      default: [],
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

InvestigationFindingSchema.index({ incident_id: 1, created_at: -1 });

export const InvestigationFinding: Model<IInvestigationFinding> =
  (mongoose.models.InvestigationFinding as Model<IInvestigationFinding>) ||
  mongoose.model<IInvestigationFinding>('InvestigationFinding', InvestigationFindingSchema);
