import mongoose, { Schema, Document } from 'mongoose';

export interface IOAuthStateRecord extends Document {
  state_token: string;
  session_id?: string;
  provider: 'google' | 'apple' | 'github';
  code_verifier?: string;
  nonce?: string;
  is_consumed: boolean;
  expires_at: Date;
  created_at: Date;
}

const OAuthStateRecordSchema = new Schema<IOAuthStateRecord>(
  {
    state_token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    session_id: {
      type: String,
      index: true,
    },
    provider: {
      type: String,
      required: true,
      enum: ['google', 'apple', 'github'],
      index: true,
    },
    code_verifier: {
      type: String,
    },
    nonce: {
      type: String,
    },
    is_consumed: {
      type: Boolean,
      default: false,
      index: true,
    },
    expires_at: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB native TTL index automatically purges expired states
    },
  },
  {
    collection: 'oauth_states',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

export const OAuthStateRecord = mongoose.model<IOAuthStateRecord>(
  'OAuthStateRecord',
  OAuthStateRecordSchema
);
