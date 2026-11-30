import crypto from 'crypto';
import mongoose from 'mongoose';
import { User, IUser } from '../models/User.js';
import { Role, IRole } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} from '../utils/token.js';
import { recordAudit } from './auditService.js';
import { ApiError } from '../utils/errors.js';
import { env } from '../config/env.js';
import { getSettingBoolean, getSettingNumber } from './settingsRuntimeService.js';

// Pre-computed dummy Argon2id hash for constant-time mitigation of user enumeration
const DUMMY_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c2VudGluZWx4X2R1bW15X3NhbHQ$51Jg0v/r1sM4+Lz04n1f6jC6p6zF6b7c8d9e0f1a2b3';

export interface LoginParams {
  usernameOrEmail: string;
  password: string;
  ipAddress: string;
  userAgent?: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    username: string;
    email: string;
    role: string;
    profile: {
      first_name: string;
      last_name: string;
      title?: string;
      department?: string;
    };
  };
}

export interface RefreshResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class AuthService {
  /**
   * Authenticate a user with email/username and password.
   */
  static async login(params: LoginParams): Promise<AuthResult> {
    const { usernameOrEmail, password, ipAddress, userAgent } = params;
    const identifier = usernameOrEmail.toLowerCase().trim();

    // Defensive check: verify database connection readyState
    if (mongoose.connection.readyState !== 1) {
      throw ApiError.serviceUnavailable(
        'Security operations database is currently connecting or offline. Please retry in a moment.',
        'DATABASE_DISCONNECTED'
      );
    }

    // 1. Look up user by username or email
    const user = await User.findOne({
      $or: [{ username: identifier }, { email: identifier }],
    })
      .select('+password_hash')
      .populate<{ role_id: IRole }>('role_id');

    // 2. Defensive timing: If user not found, perform dummy Argon2 verification
    if (!user) {
      await verifyPassword(DUMMY_HASH, password).catch(() => false);
      await recordAudit({
        actor: { username: identifier, ip_address: ipAddress, user_agent: userAgent },
        action: 'AUTH_LOGIN_FAILURE',
        target_resource: { collection_name: 'users', resource_id: identifier },
        status: 'FAILURE',
        metadata: { reason: 'User not found' },
      });
      throw ApiError.unauthorized('Invalid username or password', 'INVALID_CREDENTIALS');
    }

    const now = new Date();

    // 3. Account lockout verification (5 failed attempts within 15m)
    if (user.security.lockout_until && user.security.lockout_until > now) {
      const remainingSeconds = Math.ceil((user.security.lockout_until.getTime() - now.getTime()) / 1000);
      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_ACCOUNT_LOCKED',
        target_resource: { collection_name: 'users', resource_id: user._id.toString() },
        status: 'FAILURE',
        metadata: { remaining_lockout_seconds: remainingSeconds },
      });
      throw ApiError.locked(
        `Account is locked due to excessive failed attempts. Try again in ${remainingSeconds} seconds.`,
        'ACCOUNT_LOCKED'
      );
    }

    // 4. Check account status
    if (user.status !== 'ACTIVE') {
      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_ACCOUNT_DISABLED',
        target_resource: { collection_name: 'users', resource_id: user._id.toString() },
        status: 'FAILURE',
        metadata: { status: user.status },
      });
      throw ApiError.unauthorized('User account is disabled or suspended', 'INVALID_CREDENTIALS');
    }

    // 5. Verify password via Argon2id
    if (!user.password_hash) {
      throw ApiError.unauthorized('This account was created via OAuth. Please sign in with your connected identity provider.', 'INVALID_CREDENTIALS');
    }
    const isPasswordValid = await verifyPassword(user.password_hash, password);

    if (!isPasswordValid) {
      const maxFailedLogins = await getSettingNumber('max_failed_logins', 5, 3, 10);
      const lockoutMinutes = await getSettingNumber('lockout_duration_minutes', 15, 5, 1440);
      const failedAttempts = (user.security.failed_login_attempts || 0) + 1;
      user.security.failed_login_attempts = failedAttempts;

      let isLockedNow = false;
      if (failedAttempts >= maxFailedLogins) {
        // Lock for configured lockout duration
        user.security.lockout_until = new Date(now.getTime() + lockoutMinutes * 60 * 1000);
        user.status = 'LOCKED';
        isLockedNow = true;
      }

      await user.save();

      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: isLockedNow ? 'AUTH_ACCOUNT_LOCKED' : 'AUTH_LOGIN_FAILURE',
        target_resource: { collection_name: 'users', resource_id: user._id.toString() },
        status: 'FAILURE',
        metadata: { failed_attempts: failedAttempts, locked: isLockedNow, max_failed_logins: maxFailedLogins },
      });

      if (isLockedNow) {
        throw ApiError.locked(
          `Maximum failed attempts reached. Account has been locked for ${lockoutMinutes} minutes.`,
          'ACCOUNT_LOCKED'
        );
      }

      throw ApiError.unauthorized('Invalid username or password', 'INVALID_CREDENTIALS');
    }

    // 6. Reset failed login attempts on successful login
    if (user.security.failed_login_attempts > 0 || user.security.lockout_until) {
      user.security.failed_login_attempts = 0;
      user.security.lockout_until = undefined;
      await user.save();
    }

    const role = user.role_id as IRole;
    if (!role) {
      throw ApiError.internal('Assigned user role not found in system');
    }

    // 7. Generate Token Family and Refresh Token
    const familyId = crypto.randomUUID();
    const rawRefreshToken = generateRefreshToken();
    const hashedRefreshToken = hashToken(rawRefreshToken);
    const refreshExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await RefreshToken.create({
      token_hash: hashedRefreshToken,
      user_id: user._id,
      family_id: familyId,
      is_revoked: false,
      expires_at: refreshExpiresAt,
      created_by_ip: ipAddress,
      user_agent: userAgent || 'Unknown',
    });

    // 8. Generate Access Token
    const accessToken = generateAccessToken({
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
      role: role.name,
    });

    // 9. Record Audit Log
    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: role.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_LOGIN_SUCCESS',
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
      metadata: { family_id: familyId },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: 900, // 15 minutes
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: role.name,
        profile: {
          first_name: user.profile.first_name,
          last_name: user.profile.last_name,
          title: user.profile.title,
          department: user.profile.department,
        },
      },
    };
  }

  /**
   * Rotate a refresh token and issue a fresh access token.
   * Enforces Token Reuse Detection.
   */
  static async refresh(rawRefreshToken: string, ipAddress: string, userAgent?: string): Promise<RefreshResult> {
    if (!rawRefreshToken) {
      throw ApiError.unauthorized('Refresh token is required', 'REFRESH_TOKEN_INVALID');
    }

    const hashedToken = hashToken(rawRefreshToken);
    const tokenDoc = await RefreshToken.findOne({ token_hash: hashedToken });

    // REUSE DETECTION: If token doc was already revoked, an attacker/victim attempted to reuse it
    if (tokenDoc && tokenDoc.is_revoked) {
      // Invalidate the entire family immediately
      await RefreshToken.updateMany({ family_id: tokenDoc.family_id }, { is_revoked: true });

      await recordAudit({
        actor: {
          user_id: tokenDoc.user_id,
          username: 'UNKNOWN',
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_TOKEN_REUSE_DETECTED',
        target_resource: { collection_name: 'refresh_tokens', resource_id: tokenDoc._id.toString() },
        status: 'FAILURE',
        metadata: {
          family_id: tokenDoc.family_id,
          threat_description: 'Attempted reuse of already rotated refresh token. Revoked all family sessions.',
        },
      });

      throw ApiError.unauthorized(
        'Security alert: refresh token reuse detected. All active sessions have been invalidated.',
        'REFRESH_TOKEN_INVALID'
      );
    }

    // Token not found
    if (!tokenDoc) {
      throw ApiError.unauthorized('Invalid refresh token', 'REFRESH_TOKEN_INVALID');
    }

    // Check expiration
    if (tokenDoc.expires_at < new Date()) {
      throw ApiError.unauthorized('Refresh token has expired', 'TOKEN_EXPIRED');
    }

    // Look up user
    const user = await User.findById(tokenDoc.user_id).populate<{ role_id: IRole }>('role_id');
    if (!user || user.status !== 'ACTIVE') {
      await RefreshToken.updateMany({ family_id: tokenDoc.family_id }, { is_revoked: true });
      throw ApiError.unauthorized('User account is inactive or revoked', 'ACCOUNT_DISABLED');
    }

    const role = user.role_id as IRole;

    // ROTATE: Revoke old token
    tokenDoc.is_revoked = true;
    await tokenDoc.save();

    // Generate new refresh token in the same family
    const newRawRefreshToken = generateRefreshToken();
    const newHashedRefreshToken = hashToken(newRawRefreshToken);
    const now = new Date();
    const refreshExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    await RefreshToken.create({
      token_hash: newHashedRefreshToken,
      user_id: user._id,
      family_id: tokenDoc.family_id,
      is_revoked: false,
      expires_at: refreshExpiresAt,
      created_by_ip: ipAddress,
      user_agent: userAgent || 'Unknown',
    });

    // Generate new access token
    const newAccessToken = generateAccessToken({
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
      role: role.name,
    });

    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: role.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_TOKEN_REFRESH',
      target_resource: { collection_name: 'refresh_tokens', resource_id: tokenDoc.family_id },
      status: 'SUCCESS',
      metadata: { family_id: tokenDoc.family_id },
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
      expiresIn: 900,
    };
  }

  /**
   * Logout user and invalidate the current refresh token family.
   */
  static async logout(rawRefreshToken?: string, currentUserId?: string, ipAddress = '127.0.0.1', userAgent?: string): Promise<void> {
    if (rawRefreshToken) {
      const hashedToken = hashToken(rawRefreshToken);
      const tokenDoc = await RefreshToken.findOne({ token_hash: hashedToken });
      if (tokenDoc) {
        await RefreshToken.updateMany({ family_id: tokenDoc.family_id }, { is_revoked: true });
      }
    }

    if (currentUserId) {
      const user = await User.findById(currentUserId).populate<{ role_id: IRole }>('role_id');
      if (user) {
        await recordAudit({
          actor: {
            user_id: user._id,
            username: user.username,
            role: (user.role_id as IRole)?.name,
            ip_address: ipAddress,
            user_agent: userAgent,
          },
          action: 'AUTH_LOGOUT',
          target_resource: { collection_name: 'users', resource_id: user._id.toString() },
          status: 'SUCCESS',
        });
      }
    }
  }

  /**
   * Retrieve current user profile and permissions matrix.
   */
  static async getMe(userId: string) {
    const user = await User.findById(userId).populate<{ role_id: IRole }>('role_id');
    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    const role = user.role_id as IRole;
    const mfaEnforced = await getSettingBoolean('mfa_enforced', false);
    const sessionTimeoutMinutes = await getSettingNumber('session_timeout_minutes', 60, 15, 480);

    return {
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: role.name,
        status: user.status,
        profile: user.profile,
        created_at: user.created_at,
      },
      role: {
        name: role.name,
        display_name: role.display_name,
        description: role.description,
      },
      permissions: role.permissions,
      security_policy: {
        mfa_enforced: mfaEnforced,
        session_timeout_minutes: sessionTimeoutMinutes,
      },
    };
  }
}

