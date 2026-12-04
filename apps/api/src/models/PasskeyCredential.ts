import mongoose, { Schema, Document, Types } from 'mongoose';
import './User.js';

export interface IPasskeyCredential extends Document {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  credential_id: string;
  public_key: string;
  counter: number;
  device_type: 'singleDevice' | 'multiDevice';
  backed_up: boolean;
  transports: string[];
  aaguid?: string;
  name: string;
  is_revoked: boolean;
  revoked_at?: Date | null;
  last_used_at?: Date | null;
  created_at: Date;
}

const PasskeyCredentialSchema = new Schema<IPasskeyCredential>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    credential_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    public_key: {
      type: String,
      required: true,
    },
    counter: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    device_type: {
      type: String,
      enum: ['singleDevice', 'multiDevice'],
      default: 'singleDevice',
    },
    backed_up: {
      type: Boolean,
      default: false,
    },
    transports: {
      type: [String],
      default: [],
    },
    aaguid: {
      type: String,
      default: '',
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      default: 'Security Passkey',
    },
    is_revoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    revoked_at: {
      type: Date,
      default: null,
    },
    last_used_at: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'passkey_credentials',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

PasskeyCredentialSchema.index({ user_id: 1, is_revoked: 1 });

export const PasskeyCredential =
  (mongoose.models.PasskeyCredential as mongoose.Model<IPasskeyCredential>) ||
  mongoose.model<IPasskeyCredential>('PasskeyCredential', PasskeyCredentialSchema);
