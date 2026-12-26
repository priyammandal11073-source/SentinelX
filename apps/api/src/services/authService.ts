import crypto from 'crypto';
import mongoose from 'mongoose';
import { User, IUser } from '../models/User.js';
import { Role, IRole } from '../models/Role.js';
import { RefreshToken, AuthSessionMethod } from '../models/RefreshToken.js';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../utils/password.js';
import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} from '../utils/token.js';
import { parseUserAgent } from '../utils/userAgent.js';
import { recordAudit } from './auditService.js';
import { AuthSecurityService } from './authSecurityService.js';
import { MfaService } from './mfaService.js';
import { disconnectUserSockets } from './socketService.js';
import { ApiError } from '../utils/errors.js';
import { env } from '../config/env.js';
import { getSettingBoolean, getSettingNumber } from './settingsRuntimeService.js';

// Pre-computed dummy Argon2id hash for constant-time mitigation of user enumeration
const DUMMY_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$c2VudGluZWx4X2R1bW15X3NhbHQ$51Jg0v/r1sM4+Lz04n1f6jC6p6zF6b7c8d9e0f1a2b3';

const REMEMBER_ME_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const EPHEMERAL_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface LoginParams {
  usernameOrEmail: string;
  password: string;
  rememberMe?: boolean;
  previousRefreshToken?: string;
  ipAddress: string;
  userAgent?: string;
}

export interface RegisterParams {
  name: string;
  email: string;
  password: string;
  rememberMe?: boolean;
  previousRefreshToken?: string;
  ipAddress: string;
  userAgent?: string;
}

export interface AuthSessionUser {
  id: string;
  username: string;
  email: string;
  role: string;
  mfa_enabled?: boolean;
  profile: {
    first_name: string;
    last_name: string;
    title?: string;
    department?: string;
    avatar_url?: string;
  };
}

export interface RegisterResult {
  status: 'PENDING_APPROVAL';
  message: string;
}

const GENERIC_REGISTER_MESSAGE =
  'Enrollment request received. If eligible, your SOC Administrator will review and activate this account.';

export interface AuthResult {
  mfaRequired?: false;
  accessToken: string;
  refreshToken: string;
  rememberMe: boolean;
  expiresIn: number;
  user: AuthSessionUser;
}

export interface MfaChallengeResult {
  mfaRequired: true;
  mfaToken: string;
  expiresIn: number;
  methods: Array<'totp' | 'recovery_code'>;
  userHint: {
    username: string;
  };
}

export interface RefreshResult {
  accessToken: string;
  refreshToken: string;
  rememberMe: boolean;
  expiresIn: number;
}

export class AuthService {
  /**
   * Issues a new session (fresh family_id, refresh token, access token) for a verified user.
   * Revokes any prior session token passed in to prevent session fixation.
   */
  static async issueSessionForUser(
    user: IUser,
    options: {
      rememberMe?: boolean;
      authMethod: AuthSessionMethod;
      ipAddress: string;
      userAgent?: string;
      previousRefreshToken?: string;
      auditAction?: string;
      auditMetadata?: Record<string, unknown>;
    }
  ): Promise<AuthResult> {
    const now = new Date();
    const rememberMe = options.rememberMe !== false;
    const role = user.role_id as IRole;
    if (!role) {
      throw ApiError.internal('Assigned user role not found in system');
    }

    // Session fixation defense: invalidate any pre-existing refresh token family carried into login
    if (options.previousRefreshToken) {
      const prevHash = hashToken(options.previousRefreshToken);
      const prevDoc = await RefreshToken.findOne({ token_hash: prevHash });
      if (prevDoc && !prevDoc.is_revoked) {
        await RefreshToken.updateMany(
          { family_id: prevDoc.family_id, is_revoked: false },
          {
            $set: {
              is_revoked: true,
              revoked_at: now,
              revoked_reason: 'SESSION_ROTATED_ON_LOGIN',
            },
          }
        );
      }
    }

    const familyId = crypto.randomUUID();
    const rawRefreshToken = generateRefreshToken();
    const hashedRefreshToken = hashToken(rawRefreshToken);
    const ttlMs = rememberMe ? REMEMBER_ME_TTL_MS : EPHEMERAL_SESSION_TTL_MS;
    const refreshExpiresAt = new Date(now.getTime() + ttlMs);
    const deviceInfo = parseUserAgent(options.userAgent);

    await RefreshToken.create({
      token_hash: hashedRefreshToken,
      user_id: user._id,
      family_id: familyId,
      is_revoked: false,
      remember_me: rememberMe,
      auth_method: options.authMethod,
      device_name: deviceInfo.device_name,
      browser: deviceInfo.browser,
      os: deviceInfo.os,
      last_used_at: now,
      expires_at: refreshExpiresAt,
      created_by_ip: options.ipAddress,
      user_agent: deviceInfo.user_agent,
    });

    const accessToken = generateAccessToken({
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
      role: role.name,
      sid: familyId,
    });

    const activityEventMap: Record<AuthSessionMethod, 'LOGIN_SUCCESS' | 'MFA_SUCCESS' | 'RECOVERY_CODE_USED' | 'PASSKEY_SUCCESS' | 'OAUTH_SUCCESS'> = {
      password: 'LOGIN_SUCCESS',
      mfa_totp: 'MFA_SUCCESS',
      mfa_recovery: 'RECOVERY_CODE_USED',
      passkey: 'PASSKEY_SUCCESS',
      oauth: 'OAUTH_SUCCESS',
    };
    const activityMethodMap: Record<AuthSessionMethod, 'password' | 'totp' | 'recovery_code' | 'passkey' | 'oauth'> = {
      password: 'password',
      mfa_totp: 'totp',
      mfa_recovery: 'recovery_code',
      passkey: 'passkey',
      oauth: 'oauth',
    };

    await AuthSecurityService.recordLoginActivityAndEvaluate({
      userId: user._id,
      username: user.username,
      email: user.email,
      role: role.name,
      eventType: activityEventMap[options.authMethod],
      status: 'SUCCESS',
      authMethod: activityMethodMap[options.authMethod],
      ipAddress: options.ipAddress,
      userAgent: options.userAgent,
      sessionFamilyId: familyId,
    });

    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: role.name,
        ip_address: options.ipAddress,
        user_agent: options.userAgent,
      },
      action: options.auditAction || 'AUTH_LOGIN_SUCCESS',
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
      metadata: {
        family_id: familyId,
        auth_method: options.authMethod,
        remember_me: rememberMe,
        ...(options.auditMetadata || {}),
      },
    });

    return {
      mfaRequired: false,
      accessToken,
      refreshToken: rawRefreshToken,
      rememberMe,
      expiresIn: 900,
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: role.name,
        mfa_enabled: Boolean(user.mfa?.enabled),
        profile: {
          first_name: user.profile.first_name,
          last_name: user.profile.last_name,
          title: user.profile.title,
          department: user.profile.department,
          avatar_url: user.profile.avatar_url,
        },
      },
    };
  }

  /**
   * Authenticate a user with email/username and password.
   */
  static async login(params: LoginParams): Promise<AuthResult | MfaChallengeResult> {
    const {
      usernameOrEmail,
      password,
      rememberMe = true,
      previousRefreshToken,
      ipAddress,
      userAgent,
    } = params;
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
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        username: identifier,
        eventType: 'LOGIN_FAILURE',
        status: 'FAILURE',
        authMethod: 'password',
        ipAddress,
        userAgent,
        failureReason: 'Invalid credentials',
      });
      throw ApiError.unauthorized('Invalid username or password', 'INVALID_CREDENTIALS');
    }

    const now = new Date();

    // 3. Account lockout verification (auto-unlock once lockout window expires)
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
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: 'ACCOUNT_LOCKED',
        status: 'FAILURE',
        authMethod: 'password',
        ipAddress,
        userAgent,
        failureReason: `Account locked (${remainingSeconds}s remaining)`,
      });
      throw ApiError.locked(
        `Account is locked due to excessive failed attempts. Try again in ${remainingSeconds} seconds.`,
        'ACCOUNT_LOCKED'
      );
    } else if (user.status === 'LOCKED' && (!user.security.lockout_until || user.security.lockout_until <= now)) {
      user.status = 'ACTIVE';
      user.security.failed_login_attempts = 0;
      user.security.lockout_until = undefined;
      await user.save();
    }

    // 4. Check account status (generic error message to avoid user/status enumeration)
    if (user.status !== 'ACTIVE') {
      await verifyPassword(DUMMY_HASH, password).catch(() => false);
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
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: 'LOGIN_FAILURE',
        status: 'FAILURE',
        authMethod: 'password',
        ipAddress,
        userAgent,
        failureReason: `Account status: ${user.status}`,
      });
      throw ApiError.unauthorized('Invalid username or password', 'INVALID_CREDENTIALS');
    }

    // 5. Verify password via Argon2id
    if (!user.password_hash) {
      await verifyPassword(DUMMY_HASH, password).catch(() => false);
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: 'LOGIN_FAILURE',
        status: 'FAILURE',
        authMethod: 'password',
        ipAddress,
        userAgent,
        failureReason: 'Password login attempted on federated OAuth account',
      });
      throw ApiError.unauthorized('Invalid username or password', 'INVALID_CREDENTIALS');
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

      await AuthSecurityService.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: isLockedNow ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILURE',
        status: 'FAILURE',
        authMethod: 'password',
        ipAddress,
        userAgent,
        failureReason: isLockedNow ? 'Exceeded maximum failed login attempts' : 'Invalid password',
      });

      if (isLockedNow) {
        disconnectUserSockets(user._id.toString());
        throw ApiError.locked(
          `Maximum failed attempts reached. Account has been locked for ${lockoutMinutes} minutes.`,
          'ACCOUNT_LOCKED'
        );
      }

      throw ApiError.unauthorized('Invalid username or password', 'INVALID_CREDENTIALS');
    }

    // 6. Reset failed login attempts on successful credential check
    if (user.security.failed_login_attempts > 0 || user.security.lockout_until) {
      user.security.failed_login_attempts = 0;
      user.security.lockout_until = undefined;
      await user.save();
    }

    const role = user.role_id as IRole;
    if (!role) {
      throw ApiError.internal('Assigned user role not found in system');
    }

    // 7. Enforce TOTP MFA challenge when MFA is enabled on user account
    if (user.mfa?.enabled) {
      const challenge = await MfaService.createLoginChallenge({
        userId: user._id.toString(),
        username: user.username,
        email: user.email,
        roleName: role.name,
        rememberMe,
        authSource: 'password',
        ipAddress,
        userAgent,
      });

      return {
        mfaRequired: true,
        mfaToken: challenge.mfaToken,
        expiresIn: challenge.expiresIn,
        methods: ['totp', 'recovery_code'],
        userHint: {
          username: user.username,
        },
      };
    }

    // 8. Issue full session tokens
    return this.issueSessionForUser(user, {
      rememberMe,
      authMethod: 'password',
      ipAddress,
      userAgent,
      previousRefreshToken,
    });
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
    const now = new Date();

    // ATOMIC ROTATION: Claim and revoke the active refresh token in a single atomic operation
    // so concurrent refresh requests cannot mint duplicate token families.
    const tokenDoc = await RefreshToken.findOneAndUpdate(
      {
        token_hash: hashedToken,
        is_revoked: false,
        expires_at: { $gt: now },
      },
      {
        $set: {
          is_revoked: true,
          revoked_at: now,
          revoked_reason: 'ROTATED',
        },
      },
      { new: false }
    );

    if (!tokenDoc) {
      const existing = await RefreshToken.findOne({ token_hash: hashedToken });

      // REUSE DETECTION: Token exists and was already revoked/rotated
      if (existing && existing.is_revoked) {
        await RefreshToken.updateMany(
          { family_id: existing.family_id },
          {
            $set: {
              is_revoked: true,
              revoked_at: now,
              revoked_reason: 'TOKEN_REUSE_DETECTED',
            },
          }
        );

        await recordAudit({
          actor: {
            user_id: existing.user_id,
            username: 'UNKNOWN',
            ip_address: ipAddress,
            user_agent: userAgent,
          },
          action: 'AUTH_TOKEN_REUSE_DETECTED',
          target_resource: { collection_name: 'refresh_tokens', resource_id: existing._id.toString() },
          status: 'FAILURE',
          metadata: {
            family_id: existing.family_id,
            threat_description: 'Attempted reuse of already rotated refresh token. Revoked all family sessions.',
          },
        });

        await AuthSecurityService.createSecurityAlert({
          userId: existing.user_id,
          eventType: 'TOKEN_REUSE_DETECTED',
          severity: 'critical',
          title: 'Suspicious session token reuse detected',
          description: `A previously rotated refresh token was replayed from ${ipAddress}. That session has been terminated.`,
          ipAddress,
          userAgent,
        });

        disconnectUserSockets(existing.user_id.toString(), existing.family_id);

        throw ApiError.unauthorized(
          'Security alert: refresh token reuse detected. All active sessions have been invalidated.',
          'REFRESH_TOKEN_INVALID'
        );
      }

      if (existing && existing.expires_at <= now) {
        throw ApiError.unauthorized('Refresh token has expired', 'TOKEN_EXPIRED');
      }

      throw ApiError.unauthorized('Invalid refresh token', 'REFRESH_TOKEN_INVALID');
    }

    // Enforce configurable server-side idle session timeout against last_used_at
    const sessionTimeoutMinutes = await getSettingNumber('session_timeout_minutes', 60, 15, 480);
    const lastUsedAt = tokenDoc.last_used_at || tokenDoc.created_at;
    if (lastUsedAt && now.getTime() - new Date(lastUsedAt).getTime() > sessionTimeoutMinutes * 60_000) {
      await RefreshToken.updateMany(
        { family_id: tokenDoc.family_id },
        {
          $set: {
            is_revoked: true,
            revoked_at: now,
            revoked_reason: 'SESSION_IDLE_TIMEOUT',
          },
        }
      );
      disconnectUserSockets(tokenDoc.user_id.toString(), tokenDoc.family_id);
      throw ApiError.unauthorized(
        'Session expired due to inactivity. Please sign in again.',
        'SESSION_EXPIRED'
      );
    }

    // Look up user
    const user = await User.findById(tokenDoc.user_id).populate<{ role_id: IRole }>('role_id');
    if (!user || user.status !== 'ACTIVE') {
      await RefreshToken.updateMany({ family_id: tokenDoc.family_id }, { is_revoked: true });
      disconnectUserSockets(tokenDoc.user_id.toString());
      throw ApiError.unauthorized('User account is inactive or revoked', 'ACCOUNT_DISABLED');
    }

    const role = user.role_id as IRole;
    const rememberMe = tokenDoc.remember_me !== false;

    // Generate new refresh token in the same family preserving rememberMe and device info
    const newRawRefreshToken = generateRefreshToken();
    const newHashedRefreshToken = hashToken(newRawRefreshToken);
    const issuedAt = new Date();
    const ttlMs = rememberMe ? REMEMBER_ME_TTL_MS : EPHEMERAL_SESSION_TTL_MS;
    const refreshExpiresAt = new Date(issuedAt.getTime() + ttlMs);
    const deviceInfo = parseUserAgent(userAgent || tokenDoc.user_agent);

    await RefreshToken.create({
      token_hash: newHashedRefreshToken,
      user_id: user._id,
      family_id: tokenDoc.family_id,
      is_revoked: false,
      remember_me: rememberMe,
      auth_method: tokenDoc.auth_method || 'password',
      device_name: tokenDoc.device_name || deviceInfo.device_name,
      browser: tokenDoc.browser || deviceInfo.browser,
      os: tokenDoc.os || deviceInfo.os,
      last_used_at: now,
      expires_at: refreshExpiresAt,
      created_by_ip: ipAddress,
      user_agent: deviceInfo.user_agent,
    });

    // Generate new access token bound to session family
    const newAccessToken = generateAccessToken({
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
      role: role.name,
      sid: tokenDoc.family_id,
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
      rememberMe,
      expiresIn: 900,
    };
  }

  /**
   * Logout user and invalidate the current refresh token family.
   */
  static async logout(
    rawRefreshToken?: string,
    currentUserId?: string,
    ipAddress = '127.0.0.1',
    userAgent?: string,
    currentSessionId?: string
  ): Promise<void> {
    let resolvedUserId = currentUserId;
    let familyId: string | undefined = currentSessionId;

    if (rawRefreshToken) {
      const hashedToken = hashToken(rawRefreshToken);
      const tokenDoc = await RefreshToken.findOne({ token_hash: hashedToken });
      if (tokenDoc) {
        familyId = tokenDoc.family_id;
        if (!resolvedUserId) resolvedUserId = tokenDoc.user_id.toString();
        await RefreshToken.updateMany(
          { family_id: tokenDoc.family_id },
          {
            $set: {
              is_revoked: true,
              revoked_at: new Date(),
              revoked_reason: 'LOGOUT',
            },
          }
        );
      }
    } else if (resolvedUserId && currentSessionId) {
      await RefreshToken.updateMany(
        { user_id: resolvedUserId, family_id: currentSessionId, is_revoked: false },
        {
          $set: {
            is_revoked: true,
            revoked_at: new Date(),
            revoked_reason: 'LOGOUT',
          },
        }
      );
    }

    if (resolvedUserId) {
      disconnectUserSockets(resolvedUserId, familyId);
    }

    if (resolvedUserId) {
      const user = await User.findById(resolvedUserId).populate<{ role_id: IRole }>('role_id');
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
          metadata: familyId ? { family_id: familyId } : undefined,
        });

        await AuthSecurityService.recordLoginActivityAndEvaluate({
          userId: user._id,
          username: user.username,
          email: user.email,
          role: (user.role_id as IRole)?.name,
          eventType: 'LOGOUT',
          status: 'SUCCESS',
          authMethod: 'system',
          ipAddress,
          userAgent,
          sessionFamilyId: familyId,
        });
      }
    }
  }

  /**
   * Allows an authenticated user to change their own password and revoke other active sessions.
   */
  static async changePassword(params: {
    userId: string;
    currentPassword: string;
    newPassword: string;
    currentSessionId?: string;
    ipAddress: string;
    userAgent?: string;
  }) {
    const user = await User.findById(params.userId)
      .select('+password_hash')
      .populate<{ role_id: IRole }>('role_id');

    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    if (user.password_hash) {
      const valid = await verifyPassword(user.password_hash, params.currentPassword);
      if (!valid) {
        throw ApiError.unauthorized('Current password is incorrect', 'INVALID_CREDENTIALS');
      }
    }

    const minLength = await getSettingNumber('password_min_length', 8, 8, 32);
    const strength = validatePasswordStrength(params.newPassword, minLength);
    if (!strength.isValid) {
      throw ApiError.badRequest(strength.message || 'Password does not meet complexity requirements');
    }

    user.password_hash = await hashPassword(params.newPassword, minLength);
    user.security.password_changed_at = new Date();
    await user.save();

    // Revoke all sessions except current so compromised sessions cannot persist
    const revokeFilter: Record<string, unknown> = {
      user_id: user._id,
      is_revoked: false,
    };
    if (params.currentSessionId) {
      revokeFilter.family_id = { $ne: params.currentSessionId };
    }
    await RefreshToken.updateMany(revokeFilter, {
      $set: {
        is_revoked: true,
        revoked_at: new Date(),
        revoked_reason: 'PASSWORD_CHANGED',
      },
    });

    // Disconnect live Socket.IO connections for all revoked sessions
    disconnectUserSockets(user._id.toString(), undefined, params.currentSessionId);

    const role = user.role_id as IRole;
    let refreshedAccessToken: string | undefined;
    if (params.currentSessionId && role) {
      refreshedAccessToken = generateAccessToken({
        sub: user._id.toString(),
        username: user.username,
        email: user.email,
        role: role.name,
        sid: params.currentSessionId,
      });
    }

    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: role?.name,
        ip_address: params.ipAddress,
        user_agent: params.userAgent,
      },
      action: 'AUTH_PASSWORD_CHANGED',
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
    });

    await AuthSecurityService.createSecurityAlert({
      userId: user._id,
      eventType: 'PASSWORD_CHANGED',
      severity: 'warning',
      title: 'Account password changed',
      description: `Your password was updated from ${params.ipAddress}. Other active sessions were signed out.`,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      changed: true,
      ...(refreshedAccessToken ? { access_token: refreshedAccessToken, expires_in: 900 } : {}),
    };
  }

  /**
   * Retrieve current user profile and permissions matrix.
   */
  static async getMe(userId: string) {
    const user = await User.findById(userId).select('+password_hash').populate<{ role_id: IRole }>('role_id');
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
        has_password: Boolean(user.password_hash),
        mfa_enabled: Boolean(user.mfa?.enabled),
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

  /**
   * Self-service analyst registration. Creates an ACTIVE SECURITY_ANALYST account
   * and issues an authenticated session.
   */
  static async register(params: RegisterParams): Promise<RegisterResult> {
    const {
      name,
      email,
      password,
      ipAddress,
      userAgent,
    } = params;

    if (mongoose.connection.readyState !== 1) {
      throw ApiError.serviceUnavailable(
        'Security operations database is currently connecting or offline. Please retry in a moment.',
        'DATABASE_DISCONNECTED'
      );
    }

    const emailClean = email.toLowerCase().trim();
    const minLength = await getSettingNumber('password_min_length', 8, 8, 32);
    const passValidation = validatePasswordStrength(password, minLength);
    if (!passValidation.isValid) {
      throw ApiError.badRequest(
        passValidation.message || 'Password does not meet complexity requirements',
        'WEAK_PASSWORD'
      );
    }

    // #3 Email Enumeration Protection: if email already exists, normalize timing
    // with a dummy Argon2id check, audit privately, and return the exact same 202 message.
    const existingByEmail = await User.findOne({ email: emailClean });
    if (existingByEmail) {
      await verifyPassword(DUMMY_HASH, password).catch(() => false);
      await recordAudit({
        actor: {
          user_id: existingByEmail._id,
          username: existingByEmail.username,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_REGISTER_DUPLICATE_ATTEMPT',
        target_resource: { collection_name: 'users', resource_id: existingByEmail._id.toString() },
        status: 'FAILURE',
        metadata: { registration_method: 'self_service', existing_status: existingByEmail.status },
      });
      return {
        status: 'PENDING_APPROVAL',
        message: GENERIC_REGISTER_MESSAGE,
      };
    }

    const defaultRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
    if (!defaultRole) {
      throw ApiError.internal('Default role SECURITY_ANALYST not configured in database');
    }

    const nameParts = name.trim().split(/\s+/).filter(Boolean);
    const firstName = (nameParts[0] || 'SecOps').slice(0, 50);
    const lastName = (nameParts.slice(1).join(' ') || 'Analyst').slice(0, 50);

    let baseUsername = emailClean
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 20);
    if (baseUsername.length < 3) {
      baseUsername = `${baseUsername}analyst`.slice(0, 20);
    }

    let finalUsername = baseUsername;
    let suffix = 1;
    while (await User.exists({ username: finalUsername })) {
      finalUsername = `${baseUsername.slice(0, 16)}_${suffix++}`;
    }

    const hashedPassword = await hashPassword(password, minLength);

    // #1 Admin Approval Gate: create account as PENDING_SETUP; never issue session tokens on sign-up.
    const createdUserDoc = await User.create({
      username: finalUsername,
      email: emailClean,
      password_hash: hashedPassword,
      role_id: defaultRole._id,
      status: 'PENDING_SETUP',
      profile: {
        first_name: firstName,
        last_name: lastName,
        title: 'Security Operations Analyst',
        department: 'Threat Defense',
      },
      security: {
        failed_login_attempts: 0,
        lockout_until: undefined,
        password_changed_at: new Date(),
      },
    });

    await recordAudit({
      actor: {
        user_id: createdUserDoc._id,
        username: finalUsername,
        role: defaultRole.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_REGISTER_PENDING',
      target_resource: { collection_name: 'users', resource_id: createdUserDoc._id.toString() },
      status: 'SUCCESS',
      metadata: { registration_method: 'self_service', status: 'PENDING_SETUP' },
    });

    return {
      status: 'PENDING_APPROVAL',
      message: GENERIC_REGISTER_MESSAGE,
    };
  }
}

