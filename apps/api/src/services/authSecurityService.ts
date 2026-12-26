import mongoose, { Types } from 'mongoose';
import { LoginActivity, LoginActivityEventType } from '../models/LoginActivity.js';
import { SecurityNotification, SecurityNotificationType } from '../models/SecurityNotification.js';
import { RefreshToken, AuthSessionMethod } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { Role, IRole } from '../models/Role.js';
import { parseUserAgent } from '../utils/userAgent.js';
import { recordAudit } from './auditService.js';
import { emitUserSecurityNotification, disconnectUserSockets } from './socketService.js';
import { ApiError } from '../utils/errors.js';

export interface RecordAuthActivityParams {
  userId?: Types.ObjectId | string | null;
  username: string;
  email?: string;
  role?: string;
  eventType: LoginActivityEventType;
  status: 'SUCCESS' | 'FAILURE' | 'CHALLENGE';
  authMethod: 'password' | 'totp' | 'recovery_code' | 'passkey' | 'oauth' | 'system';
  ipAddress: string;
  userAgent?: string;
  failureReason?: string;
  sessionFamilyId?: string;
}

export interface CreateSecurityAlertParams {
  userId: Types.ObjectId | string;
  eventType: SecurityNotificationType;
  severity: 'critical' | 'high' | 'warning' | 'info';
  title: string;
  description: string;
  ipAddress?: string;
  userAgent?: string;
}

export class AuthSecurityService {
  /**
   * Persists a security notification for an operator and pushes it in real time over Socket.IO.
   */
  static async createSecurityAlert(params: CreateSecurityAlertParams) {
    if (mongoose.connection?.readyState !== 1) return null;

    const uid =
      typeof params.userId === 'string' ? new Types.ObjectId(params.userId) : params.userId;
    const deviceInfo = parseUserAgent(params.userAgent);

    const doc = await SecurityNotification.create({
      user_id: uid,
      event_type: params.eventType,
      severity: params.severity,
      title: params.title,
      description: params.description,
      ip_address: params.ipAddress || undefined,
      device: params.userAgent ? deviceInfo.device_name : undefined,
      browser: params.userAgent ? `${deviceInfo.browser} / ${deviceInfo.os}` : undefined,
      read: false,
    });

    emitUserSecurityNotification(uid.toString(), {
      id: doc._id.toString(),
      event_type: doc.event_type,
      severity: doc.severity,
      title: doc.title,
      description: doc.description,
      ip_address: doc.ip_address,
      device: doc.device,
      browser: doc.browser,
      read: doc.read,
      created_at: doc.created_at,
    });

    return doc;
  }

  /**
   * Records login activity, performs device/anomaly evaluation, and emits real backend alerts.
   */
  static async recordLoginActivityAndEvaluate(params: RecordAuthActivityParams) {
    if (mongoose.connection?.readyState !== 1) return { isNewDevice: false };

    const deviceInfo = parseUserAgent(params.userAgent);
    const uid =
      params.userId && Types.ObjectId.isValid(params.userId)
        ? new Types.ObjectId(params.userId)
        : null;

    let isNewDevice = false;
    let isNewIp = false;

    if (uid && params.status === 'SUCCESS') {
      const priorSuccessCount = await LoginActivity.countDocuments({
        user_id: uid,
        status: 'SUCCESS',
      });

      if (priorSuccessCount > 0) {
        const seenSameDevice = await LoginActivity.exists({
          user_id: uid,
          status: 'SUCCESS',
          browser: deviceInfo.browser,
          os: deviceInfo.os,
        });
        isNewDevice = !seenSameDevice;

        const seenSameIp = await LoginActivity.exists({
          user_id: uid,
          status: 'SUCCESS',
          ip_address: params.ipAddress,
        });
        isNewIp = !seenSameIp;
      }
    }

    await LoginActivity.create({
      user_id: uid,
      username: params.username,
      email: params.email,
      event_type: params.eventType,
      status: params.status,
      auth_method: params.authMethod,
      ip_address: params.ipAddress,
      user_agent: deviceInfo.user_agent,
      browser: deviceInfo.browser,
      os: deviceInfo.os,
      device_name: deviceInfo.device_name,
      is_new_device: isNewDevice,
      failure_reason: params.failureReason || undefined,
      session_family_id: params.sessionFamilyId || undefined,
    });

    if (uid && params.status === 'SUCCESS') {
      if (isNewDevice) {
        await this.createSecurityAlert({
          userId: uid,
          eventType: 'NEW_DEVICE_LOGIN',
          severity: 'warning',
          title: 'New device sign-in detected',
          description: `Successful ${params.authMethod} sign-in from ${deviceInfo.device_name} (${params.ipAddress}).`,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
        });

        await recordAudit({
          actor: {
            user_id: uid,
            username: params.username,
            role: params.role,
            ip_address: params.ipAddress,
            user_agent: params.userAgent,
          },
          action: 'AUTH_NEW_DEVICE_DETECTED',
          target_resource: { collection_name: 'users', resource_id: uid.toString() },
          status: 'SUCCESS',
          metadata: {
            device_name: deviceInfo.device_name,
            browser: deviceInfo.browser,
            os: deviceInfo.os,
            is_new_ip: isNewIp,
          },
        });
      } else {
        // Check if there were multiple recent failed attempts before this successful login
        const thirtyMinutesAgo = new Date(Date.now() - 30 * 60_000);
        const recentFailures = await LoginActivity.countDocuments({
          user_id: uid,
          status: 'FAILURE',
          created_at: { $gte: thirtyMinutesAgo },
        });
        if (recentFailures >= 2 || isNewIp) {
          await this.createSecurityAlert({
            userId: uid,
            eventType: 'UNUSUAL_LOGIN_ATTEMPT',
            severity: 'warning',
            title: isNewIp ? 'Sign-in from new IP address' : 'Sign-in after failed attempts',
            description: isNewIp
              ? `Account accessed from ${params.ipAddress} using ${deviceInfo.device_name}.`
              : `Successful sign-in from ${params.ipAddress} following ${recentFailures} recent failed attempt(s).`,
            ipAddress: params.ipAddress,
            userAgent: params.userAgent,
          });
        }
      }
    }

    if (uid && params.status === 'FAILURE') {
      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60_000);
      const recentFailures = await LoginActivity.countDocuments({
        user_id: uid,
        status: 'FAILURE',
        created_at: { $gte: fifteenMinutesAgo },
      });

      if (params.eventType === 'ACCOUNT_LOCKED' || recentFailures === 3 || recentFailures === 5) {
        await this.createSecurityAlert({
          userId: uid,
          eventType: 'REPEATED_FAILED_AUTH',
          severity: params.eventType === 'ACCOUNT_LOCKED' ? 'critical' : 'high',
          title:
            params.eventType === 'ACCOUNT_LOCKED'
              ? 'Account locked due to failed logins'
              : 'Repeated failed authentication attempts',
          description:
            params.eventType === 'ACCOUNT_LOCKED'
              ? `Account temporarily locked after repeated failures from ${params.ipAddress} (${deviceInfo.device_name}).`
              : `${recentFailures} failed authentication attempts detected in the last 15 minutes from ${params.ipAddress}.`,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
        });
      }
    }

    return { isNewDevice };
  }

  /**
   * Lists active (non-revoked, unexpired) refresh-token session families for a user.
   */
  static async listUserSessions(userId: string, currentSessionId?: string) {
    const uid = new Types.ObjectId(userId);
    const now = new Date();

    const activeTokens = await RefreshToken.find({
      user_id: uid,
      is_revoked: false,
      expires_at: { $gt: now },
    })
      .sort({ last_used_at: -1, created_at: -1 })
      .lean();

    // Deduplicate by family_id (keep the latest token in each family)
    const seenFamilies = new Set<string>();
    const sessions = [];

    for (const token of activeTokens) {
      if (seenFamilies.has(token.family_id)) continue;
      seenFamilies.add(token.family_id);

      const parsed =
        token.browser && token.browser !== 'Unknown Browser'
          ? { browser: token.browser, os: token.os, device_name: token.device_name }
          : parseUserAgent(token.user_agent);

      sessions.push({
        session_id: token.family_id,
        device_name: parsed.device_name,
        browser: parsed.browser,
        os: parsed.os,
        ip_address: token.created_by_ip,
        auth_method: (token.auth_method || 'password') as AuthSessionMethod,
        remember_me: token.remember_me !== false,
        created_at: token.created_at,
        last_used_at: token.last_used_at || token.created_at,
        expires_at: token.expires_at,
        is_current: Boolean(currentSessionId && token.family_id === currentSessionId),
      });
    }

    return sessions;
  }

  /**
   * Revokes a specific session family belonging to the user.
   */
  static async revokeUserSession(
    userId: string,
    familyId: string,
    ipAddress: string,
    userAgent?: string
  ) {
    const uid = new Types.ObjectId(userId);
    const now = new Date();

    const result = await RefreshToken.updateMany(
      { user_id: uid, family_id: familyId, is_revoked: false },
      {
        $set: {
          is_revoked: true,
          revoked_at: now,
          revoked_reason: 'REVOKED_BY_USER',
        },
      }
    );

    if (result.matchedCount === 0) {
      throw ApiError.notFound('Active session not found or already revoked', 'SESSION_NOT_FOUND');
    }

    disconnectUserSockets(userId, familyId);

    const user = await User.findById(uid).populate<{ role_id: IRole }>('role_id');
    if (user) {
      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_SESSION_REVOKED',
        target_resource: { collection_name: 'refresh_tokens', resource_id: familyId },
        status: 'SUCCESS',
      });

      await this.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: 'SESSION_REVOKED',
        status: 'SUCCESS',
        authMethod: 'system',
        ipAddress,
        userAgent,
        sessionFamilyId: familyId,
      });

      await this.createSecurityAlert({
        userId: user._id,
        eventType: 'SESSION_REVOKED',
        severity: 'info',
        title: 'Session revoked',
        description: `Session ${familyId.slice(0, 8)}… was revoked from ${ipAddress}.`,
        ipAddress,
        userAgent,
      });
    }

    return { revoked: true, session_id: familyId };
  }

  /**
   * Revokes all active sessions for the user except the current session (if provided).
   */
  static async revokeOtherSessions(
    userId: string,
    currentSessionId: string | undefined,
    ipAddress: string,
    userAgent?: string
  ) {
    const uid = new Types.ObjectId(userId);
    const now = new Date();

    const filter: Record<string, unknown> = {
      user_id: uid,
      is_revoked: false,
    };
    if (currentSessionId) {
      filter.family_id = { $ne: currentSessionId };
    }

    const result = await RefreshToken.updateMany(filter, {
      $set: {
        is_revoked: true,
        revoked_at: now,
        revoked_reason: 'REVOKED_ALL_OTHER_SESSIONS',
      },
    });

    disconnectUserSockets(userId, undefined, currentSessionId);

    const user = await User.findById(uid).populate<{ role_id: IRole }>('role_id');
    if (user && result.modifiedCount > 0) {
      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_ALL_OTHER_SESSIONS_REVOKED',
        target_resource: { collection_name: 'users', resource_id: user._id.toString() },
        status: 'SUCCESS',
        metadata: { revoked_tokens: result.modifiedCount },
      });

      await this.createSecurityAlert({
        userId: user._id,
        eventType: 'SESSION_REVOKED',
        severity: 'warning',
        title: 'All other sessions signed out',
        description: `Revoked all other active sessions from ${ipAddress}.`,
        ipAddress,
        userAgent,
      });
    }

    return { revoked_count: result.modifiedCount };
  }

  /**
   * Lists recent login activity entries for the user.
   */
  static async listUserLoginActivity(userId: string, limit = 30) {
    const uid = new Types.ObjectId(userId);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));

    return LoginActivity.find({ user_id: uid })
      .sort({ created_at: -1 })
      .limit(safeLimit)
      .lean();
  }

  /**
   * Lists user security alerts and unread count.
   */
  static async listUserSecurityAlerts(userId: string, limit = 30) {
    const uid = new Types.ObjectId(userId);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));

    const [alerts, unreadCount] = await Promise.all([
      SecurityNotification.find({ user_id: uid })
        .sort({ created_at: -1 })
        .limit(safeLimit)
        .lean(),
      SecurityNotification.countDocuments({ user_id: uid, read: false }),
    ]);

    return { alerts, unread_count: unreadCount };
  }

  static async markSecurityAlertRead(userId: string, alertId: string) {
    if (!Types.ObjectId.isValid(alertId)) {
      throw ApiError.badRequest('Invalid security alert ID');
    }
    const updated = await SecurityNotification.findOneAndUpdate(
      { _id: new Types.ObjectId(alertId), user_id: new Types.ObjectId(userId) },
      { $set: { read: true, read_at: new Date() } },
      { new: true }
    );
    if (!updated) {
      throw ApiError.notFound('Security notification not found');
    }
    return updated;
  }

  static async markAllSecurityAlertsRead(userId: string) {
    await SecurityNotification.updateMany(
      { user_id: new Types.ObjectId(userId), read: false },
      { $set: { read: true, read_at: new Date() } }
    );
    return { success: true };
  }

  /**
   * Logs a password recovery request from the login modal and notifies SOC admins.
   * Never discloses whether an account exists in the HTTP response.
   */
  static async submitPasswordRecoveryRequest(
    identifier: string,
    ipAddress: string,
    userAgent?: string
  ) {
    const clean = identifier.trim().toLowerCase();
    const targetUser = await User.findOne({
      $or: [{ username: clean }, { email: clean }],
    }).populate<{ role_id: IRole }>('role_id');

    await recordAudit({
      actor: {
        user_id: targetUser?._id || null,
        username: targetUser?.username || clean,
        role: (targetUser?.role_id as IRole)?.name || 'ANONYMOUS',
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_RECOVERY_REQUESTED',
      target_resource: {
        collection_name: 'users',
        resource_id: targetUser ? targetUser._id.toString() : clean,
      },
      status: 'SUCCESS',
      metadata: { account_matched: Boolean(targetUser) },
    });

    if (targetUser) {
      await this.createSecurityAlert({
        userId: targetUser._id,
        eventType: 'PASSWORD_RECOVERY_REQUESTED',
        severity: 'warning',
        title: 'Password recovery requested',
        description: `A passphrase recovery escalation was submitted for your account from ${ipAddress}.`,
        ipAddress,
        userAgent,
      });
    } else {
      // Notify active admins of unknown identifier recovery attempt if any admin exists
      const adminRole = await Role.findOne({ name: 'ADMIN' });
      if (adminRole) {
        const admins = await User.find({ role_id: adminRole._id, status: 'ACTIVE' }).select('_id');
        for (const admin of admins.slice(0, 3)) {
          await this.createSecurityAlert({
            userId: admin._id,
            eventType: 'PASSWORD_RECOVERY_REQUESTED',
            severity: 'info',
            title: 'Operator recovery request submitted',
            description: `Recovery escalation submitted for identifier "${clean.slice(0, 64)}" from ${ipAddress}.`,
            ipAddress,
            userAgent,
          });
        }
      }
    }

    return {
      accepted: true,
      message:
        'If an operator account matches that identifier, a SOC administrator rotation notice has been logged.',
    };
  }
}
