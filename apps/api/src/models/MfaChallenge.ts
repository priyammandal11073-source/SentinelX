import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export interface IMfaChallenge extends Document {
  _id: Types.ObjectId;
  challenge_id: string;
  user_id: Types.ObjectId;
  remember_me: boolean;
  auth_source: 'password' | 'oauth';
  oauth_provider?: string | null;
  attempts: number;
  max_attempts: number;
  is_consumed: boolean;
  ip_address: string;
  user_agent: string;
  expires_at: Date;
  created_at: Date;
}

const MfaChallengeSchema = new Schema<IMfaChallenge>(
  {
    challenge_id: {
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
    remember_me: {
      type: Boolean,
      default: true,
    },
    auth_source: {
      type: String,
      enum: ['password', 'oauth'],
      default: 'password',
    },
    oauth_provider: {
      type: String,
      default: null,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    max_attempts: {
      type: Number,
      default: 5,
      min: 1,
    },
    is_consumed: {
      type: Boolean,
      default: false,
      index: true,
    },
    ip_address: {
      type: String,
      default: '127.0.0.1',
    },
    user_agent: {
      type: String,
      default: 'Unknown',
    },
    expires_at: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    collection: 'mfa_challenges',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

export const MfaChallenge =
  (mongoose.models.MfaChallenge as mongoose.Model<IMfaChallenge>) ||
  mongoose.model<IMfaChallenge>('MfaChallenge', MfaChallengeSchema);
