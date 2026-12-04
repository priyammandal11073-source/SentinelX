import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export interface IWebAuthnChallenge extends Document {
  _id: Types.ObjectId;
  challenge_token: string;
  challenge: string;
  type: 'registration' | 'authentication';
  user_id?: Types.ObjectId | null;
  remember_me: boolean;
  rp_id: string;
  origin: string;
  is_consumed: boolean;
  expires_at: Date;
  created_at: Date;
}

const WebAuthnChallengeSchema = new Schema<IWebAuthnChallenge>(
  {
    challenge_token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    challenge: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['registration', 'authentication'],
      required: true,
    },
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    remember_me: {
      type: Boolean,
      default: true,
    },
    rp_id: {
      type: String,
      required: true,
    },
    origin: {
      type: String,
      required: true,
    },
    is_consumed: {
      type: Boolean,
      default: false,
      index: true,
    },
    expires_at: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    collection: 'webauthn_challenges',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

export const WebAuthnChallenge =
  (mongoose.models.WebAuthnChallenge as mongoose.Model<IWebAuthnChallenge>) ||
  mongoose.model<IWebAuthnChallenge>('WebAuthnChallenge', WebAuthnChallengeSchema);
