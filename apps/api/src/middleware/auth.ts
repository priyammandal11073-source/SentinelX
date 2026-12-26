import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/token.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { IRole, RoleName, ActionType } from '../models/Role.js';
import { getSettingNumber } from '../services/settingsRuntimeService.js';
import { ApiError } from '../utils/errors.js';
import '../types/auth.js';

/**
 * Validates JWT Access Token from the Authorization Bearer header
 * and attaches the authenticated user and permissions to the Request object.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Authentication token is required', 'AUTH_REQUIRED'));
  }

  const token = authHeader.substring(7).trim();

  if (!token) {
    return next(ApiError.unauthorized('Authentication token is required', 'AUTH_REQUIRED'));
  }

  try {
    const decoded = verifyAccessToken(token);

    // Fetch user with role details
    const user = await User.findById(decoded.sub).populate<{ role_id: IRole }>('role_id');

    if (!user) {
      return next(ApiError.unauthorized('User account not found', 'AUTH_REQUIRED'));
    }

    if (user.status !== 'ACTIVE') {
      return next(
        ApiError.unauthorized(`User account is ${user.status.toLowerCase()}`, 'ACCOUNT_DISABLED')
      );
    }

    const role = user.role_id;
    if (!role) {
      return next(ApiError.unauthorized('User role is unassigned or invalid', 'AUTH_REQUIRED'));
    }

    // Invalidate access tokens issued prior to a password reset / revocation event
    if (user.security?.password_changed_at) {
      const passwordChangedAtSec = Math.floor(user.security.password_changed_at.getTime() / 1000);
      if (decoded.iat < passwordChangedAtSec) {
        return next(
          ApiError.unauthorized('Password recently changed. Please authenticate again.', 'TOKEN_REVOKED')
        );
      }
    }

    // If token is bound to a session family (sid), verify session has not been revoked or idle-expired
    if (decoded.sid) {
      const now = new Date();
      const activeSession = await RefreshToken.findOne({
        family_id: decoded.sid,
        user_id: user._id,
        is_revoked: false,
        expires_at: { $gt: now },
      })
        .select('last_used_at created_at')
        .lean();
      if (!activeSession) {
        return next(
          ApiError.unauthorized('Session has been revoked or expired. Please sign in again.', 'SESSION_REVOKED')
        );
      }
      const sessionTimeoutMinutes = await getSettingNumber('session_timeout_minutes', 60, 15, 480);
      const lastUsed = activeSession.last_used_at || activeSession.created_at;
      if (lastUsed && now.getTime() - new Date(lastUsed).getTime() > sessionTimeoutMinutes * 60_000) {
        await RefreshToken.updateMany(
          { family_id: decoded.sid, user_id: user._id, is_revoked: false },
          { $set: { is_revoked: true, revoked_at: now, revoked_reason: 'SESSION_IDLE_TIMEOUT' } }
        );
        return next(
          ApiError.unauthorized('Session expired due to inactivity. Please sign in again.', 'SESSION_EXPIRED')
        );
      }
    }

    // Attach strongly-typed user context
    req.user = {
      id: user._id.toString(),
      _id: user._id,
      username: user.username,
      email: user.email,
      role: role.name,
      status: user.status,
      permissions: role.permissions || [],
      sid: decoded.sid,
    };

    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Access token has expired', 'TOKEN_EXPIRED'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(ApiError.unauthorized('Invalid authentication token', 'AUTH_REQUIRED'));
    }
    return next(err);
  }
}

/**
 * Reusable role-based authorization middleware.
 * Explicitly denies access if the authenticated user's role is not in the allowed list.
 */
export function authorizeRoles(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Access forbidden: requires one of the following roles: [${allowedRoles.join(', ')}]`,
          'FORBIDDEN_INSUFFICIENT_ROLE'
        )
      );
    }

    next();
  };
}

/**
 * Reusable permission-based authorization middleware.
 * Checks module and action access. Administrators are granted all permissions by design.
 */
export function authorizePermission(module: string, action: ActionType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED'));
    }

    // Platform Administrator has universal bypass
    if (req.user.role === 'ADMIN') {
      return next();
    }

    const normalizedModule = module.toLowerCase().trim();
    const hasPermission = req.user.permissions.some(
      (perm) =>
        perm.module.toLowerCase() === normalizedModule &&
        perm.actions.includes(action)
    );

    if (!hasPermission) {
      return next(
        ApiError.forbidden(
          `Access forbidden: missing permission ${action} on module '${normalizedModule}'`,
          'FORBIDDEN_INSUFFICIENT_ROLE'
        )
      );
    }

    next();
  };
}

