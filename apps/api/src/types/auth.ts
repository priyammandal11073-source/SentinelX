import { Types } from 'mongoose';
import { RoleName, ActionType, IPermission } from '../models/Role.js';
import { UserStatus } from '../models/User.js';

export interface IAuthUser {
  id: string;
  _id: Types.ObjectId;
  username: string;
  email: string;
  role: RoleName;
  status: UserStatus;
  permissions: IPermission[];
  sid?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: IAuthUser;
    }
  }
}

