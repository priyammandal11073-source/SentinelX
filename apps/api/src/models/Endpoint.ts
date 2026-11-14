import mongoose, { Document, Schema, Types } from 'mongoose';

export type OSFamily = 'windows' | 'linux' | 'darwin';
export type EnvironmentTier = 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
export type CriticalityLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface INetworkInterface {
  interface_name: string;
  mac_address: string;
  ipv4: string[];
  ipv6?: string[];
}

export interface IOSDetails {
  platform: string;
  release: string;
  build?: string;
  arch: 'x64' | 'arm64' | 'x86';
}

export interface IEndpoint extends Document {
  endpoint_id: string;
  hostname: string;
  os_family: OSFamily;
  os_details: IOSDetails;
  network_interfaces: INetworkInterface[];
  environment: EnvironmentTier;
  criticality: CriticalityLevel;
  active_agent_id?: Types.ObjectId;
  first_seen_at: Date;
  last_seen_at: Date;
  is_isolated: boolean;
  is_disabled: boolean;
  is_investigating?: boolean;
  tags?: string[];
  created_at: Date;
  updated_at: Date;
}

const NetworkInterfaceSchema = new Schema<INetworkInterface>(
  {
    interface_name: { type: String, required: true },
    mac_address: { type: String, required: true },
    ipv4: [{ type: String, required: true }],
    ipv6: [{ type: String }],
  },
  { _id: false }
);

const OSDetailsSchema = new Schema<IOSDetails>(
  {
    platform: { type: String, required: true },
    release: { type: String, required: true },
    build: { type: String },
    arch: { type: String, enum: ['x64', 'arm64', 'x86'], required: true, default: 'x64' },
  },
  { _id: false }
);

const EndpointSchema = new Schema<IEndpoint>(
  {
    endpoint_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    hostname: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    os_family: {
      type: String,
      enum: ['windows', 'linux', 'darwin'],
      required: true,
    },
    os_details: {
      type: OSDetailsSchema,
      required: true,
    },
    network_interfaces: {
      type: [NetworkInterfaceSchema],
      default: [],
    },
    environment: {
      type: String,
      enum: ['DEVELOPMENT', 'STAGING', 'PRODUCTION'],
      default: 'DEVELOPMENT',
      required: true,
    },
    criticality: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
      required: true,
    },
    active_agent_id: {
      type: Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
    },
    first_seen_at: {
      type: Date,
      default: Date.now,
      required: true,
    },
    last_seen_at: {
      type: Date,
      default: Date.now,
      required: true,
    },
    is_isolated: {
      type: Boolean,
      default: false,
      required: true,
    },
    is_disabled: {
      type: Boolean,
      default: false,
      required: true,
    },
    is_investigating: {
      type: Boolean,
      default: false,
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Compound indexes for asset inventory querying, filtering and sorting
EndpointSchema.index({ last_seen_at: -1, criticality: 1 });
EndpointSchema.index({ hostname: 1, endpoint_id: 1, os_family: 1 });
EndpointSchema.index({ is_disabled: 1, last_seen_at: -1 });

export const Endpoint =
  (mongoose.models.Endpoint as mongoose.Model<IEndpoint>) ||
  mongoose.model<IEndpoint>('Endpoint', EndpointSchema, 'endpoints');

