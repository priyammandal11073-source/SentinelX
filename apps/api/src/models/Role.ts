import mongoose, { Schema, Document, Types } from 'mongoose';

export type BuiltInRoleName = 'ADMIN' | 'SOC_MANAGER' | 'INCIDENT_RESPONDER' | 'SECURITY_ANALYST';
export type RoleName = BuiltInRoleName | string;
export type ActionType = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'EXECUTE';

export interface IPermission {
  module: string;
  actions: ActionType[];
}

export interface IRole extends Document {
  _id: Types.ObjectId;
  name: RoleName;
  display_name: string;
  description: string;
  is_system_role: boolean;
  permissions: IPermission[];
  created_at: Date;
  updated_at: Date;
}

const PermissionSubSchema = new Schema<IPermission>(
  {
    module: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    actions: {
      type: [String],
      enum: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'],
      required: true,
      default: ['READ'],
    },
  },
  { _id: false }
);

const RoleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    display_name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    is_system_role: {
      type: Boolean,
      default: true,
    },
    permissions: {
      type: [PermissionSubSchema],
      default: [],
    },
  },
  {
    collection: 'roles_permissions',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const Role =
  (mongoose.models.Role as mongoose.Model<IRole>) ||
  mongoose.model<IRole>('Role', RoleSchema);

