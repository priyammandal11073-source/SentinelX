import mongoose, { Schema, Document, Types } from 'mongoose';
import { IRole } from './Role.js';
import './Role.js'; // Ensure Role model is registered with Mongoose for populate('role_id')

export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING_SETUP';

export interface IUserProfile {
  first_name: string;
  last_name: string;
  title?: string;
  department?: string;
  avatar_url?: string;
}

export interface IOAuthProvider {
  provider: 'google' | 'apple' | 'github' | 'microsoft';
  provider_user_id: string;
  email?: string;
  email_verified: boolean;
  avatar_url?: string;
  linked_at: Date;
}

export interface IRecoveryCodeEntry {
  code_hash: string;
  used_at?: Date | null;
}

export interface IUserMfa {
  enabled: boolean;
  secret_encrypted?: string | null;
  pending_secret_encrypted?: string | null;
  pending_created_at?: Date | null;
  enabled_at?: Date | null;
  last_totp_step?: number | null;
  recovery_codes: IRecoveryCodeEntry[];
}

export interface IUserSecurity {
  failed_login_attempts: number;
  lockout_until?: Date;
  password_changed_at: Date;
  refresh_token_family?: string;
}

export interface IUser extends Document {
  _id: Types.ObjectId;
  username: string;
  email: string;
  password_hash?: string;
  role_id: Types.ObjectId | IRole;
  status: UserStatus;
  profile: IUserProfile;
  security: IUserSecurity;
  mfa: IUserMfa;
  oauth_providers: IOAuthProvider[];
  created_at: Date;
  updated_at: Date;
}

const UserProfileSchema = new Schema<IUserProfile>(
  {
    first_name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    last_name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    department: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    avatar_url: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { _id: false }
);

const OAuthProviderSchema = new Schema<IOAuthProvider>(
  {
    provider: {
      type: String,
      required: true,
      enum: ['google', 'apple', 'github', 'microsoft'],
    },
    provider_user_id: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    email_verified: {
      type: Boolean,
      default: false,
    },
    avatar_url: {
      type: String,
      trim: true,
    },
    linked_at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const UserSecuritySchema = new Schema<IUserSecurity>(
  {
    failed_login_attempts: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    lockout_until: {
      type: Date,
      default: null,
    },
    password_changed_at: {
      type: Date,
      default: Date.now,
    },
    refresh_token_family: {
      type: String,
      default: null,
    },
  },
  { _id: false }
);

const RecoveryCodeSchema = new Schema<IRecoveryCodeEntry>(
  {
    code_hash: { type: String, required: true },
    used_at: { type: Date, default: null },
  },
  { _id: false }
);

const UserMfaSchema = new Schema<IUserMfa>(
  {
    enabled: { type: Boolean, default: false, required: true },
    secret_encrypted: { type: String, default: null, select: false },
    pending_secret_encrypted: { type: String, default: null, select: false },
    pending_created_at: { type: Date, default: null },
    enabled_at: { type: Date, default: null },
    last_totp_step: { type: Number, default: null },
    recovery_codes: { type: [RecoveryCodeSchema], default: [], select: false },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[a-zA-Z0-9_-]{3,30}$/, 'Username must be 3-30 alphanumeric characters, underscores or dashes'],
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address format'],
      index: true,
    },
    password_hash: {
      type: String,
      required: false,
      select: false, // Never return password hashes in queries by default
    },
    role_id: {
      type: Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'LOCKED', 'PENDING_SETUP'],
      default: 'ACTIVE',
      required: true,
      index: true,
    },
    profile: {
      type: UserProfileSchema,
      required: true,
    },
    security: {
      type: UserSecuritySchema,
      required: true,
      default: () => ({
        failed_login_attempts: 0,
        password_changed_at: new Date(),
      }),
    },
    mfa: {
      type: UserMfaSchema,
      required: true,
      default: () => ({
        enabled: false,
        recovery_codes: [],
      }),
    },
    oauth_providers: {
      type: [OAuthProviderSchema],
      default: [],
    },
  },
  {
    collection: 'users',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound index for administrative filtering
UserSchema.index({ status: 1, role_id: 1 });
// Index for fast OAuth provider identity lookup
UserSchema.index({ 'oauth_providers.provider': 1, 'oauth_providers.provider_user_id': 1 });

export const User =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>('User', UserSchema);

