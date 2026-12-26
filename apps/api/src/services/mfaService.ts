import crypto from 'crypto';
import * as OTPAuth from 'otpauth';
import { User } from '../models/User.js';
import { IRole } from '../models/Role.js';
import { MfaChallenge } from '../models/MfaChallenge.js';
import { encryptSettingValue, decryptSettingValue, timingSafeEqualStrings } from '../utils/crypto.js';
import { verifyPassword } from '../utils/password.js';
import { hashToken } from '../utils/token.js';
import { recordAudit } from './auditService.js';
import { AuthSecurityService } from './authSecurityService.js';
import { getSettingBoolean } from './settingsRuntimeService.js';
import { ApiError } from '../utils/errors.js';

const RECOVERY_CODE_COUNT = 8;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateReadableRecoveryCode(): string {
  const bytes = crypto.randomBytes(12);
  let chars = '';
  for (let i = 0; i < 12; i++) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

function normalizeRecoveryCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function createTotpInstance(secretBase32: string, accountLabel: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: 'SentinelX SOC',
    label: accountLabel,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

export class MfaService {
  /**
   * Returns current MFA enrollment status and recovery code count for a user.
   */
  static async getMfaStatus(userId: string) {
    const user = await User.findById(userId).select('+mfa.recovery_codes');
    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    const mfaEnforced = await getSettingBoolean('mfa_enforced', false);
    const remainingCodes = (user.mfa?.recovery_codes || []).filter((c) => !c.used_at).length;

    return {
      enabled: Boolean(user.mfa?.enabled),
      enabled_at: user.mfa?.enabled_at || null,
      recovery_codes_remaining: remainingCodes,
      mfa_enforced: mfaEnforced,
    };
  }

  /**
   * Starts TOTP MFA setup by generating a new encrypted pending secret and otpauth URI.
   */
  static async generateTotpSetup(userId: string) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    const secret = new OTPAuth.Secret({ size: 20 });
    const totp = createTotpInstance(secret.base32, user.email || user.username);
    const encryptedPending = encryptSettingValue(secret.base32);

    if (!user.mfa) {
      user.mfa = { enabled: false, recovery_codes: [] };
    }
    user.mfa.pending_secret_encrypted = encryptedPending;
    user.mfa.pending_created_at = new Date();
    await user.save();

    return {
      otpauth_uri: totp.toString(),
      manual_secret: secret.base32,
      issuer: 'SentinelX SOC',
      account: user.email || user.username,
    };
  }

  /**
   * Verifies a 6-digit TOTP code against the user's pending secret and enables MFA,
   * issuing single-use recovery codes.
   */
  static async verifyAndEnableTotp(
    userId: string,
    rawCode: string,
    ipAddress: string,
    userAgent?: string
  ) {
    const cleanCode = String(rawCode || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      throw ApiError.badRequest('Enter a valid 6-digit authenticator code', 'INVALID_MFA_CODE');
    }

    const user = await User.findById(userId)
      .select('+mfa.pending_secret_encrypted +mfa.secret_encrypted +mfa.recovery_codes')
      .populate<{ role_id: IRole }>('role_id');
    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    if (!user.mfa?.pending_secret_encrypted || !user.mfa.pending_created_at) {
      throw ApiError.badRequest('No pending MFA setup found. Start setup again.', 'MFA_SETUP_EXPIRED');
    }

    // Pending setup expires after 15 minutes
    if (Date.now() - new Date(user.mfa.pending_created_at).getTime() > 15 * 60_000) {
      user.mfa.pending_secret_encrypted = null;
      user.mfa.pending_created_at = null;
      await user.save();
      throw ApiError.badRequest('MFA setup session expired. Please generate a new QR code.', 'MFA_SETUP_EXPIRED');
    }

    const plainSecret = decryptSettingValue(user.mfa.pending_secret_encrypted);
    const totp = createTotpInstance(plainSecret, user.email || user.username);
    const delta = totp.validate({ token: cleanCode, window: 1 });

    if (delta === null) {
      throw ApiError.unauthorized('Invalid 6-digit verification code. Check your authenticator clock and retry.', 'INVALID_MFA_CODE');
    }

    const plainRecoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      generateReadableRecoveryCode()
    );
    const hashedRecoveryEntries = plainRecoveryCodes.map((code) => ({
      code_hash: hashToken(normalizeRecoveryCode(code)),
      used_at: null,
    }));

    const currentStep = Math.floor(Date.now() / 1000 / 30) + delta;

    user.mfa.enabled = true;
    user.mfa.secret_encrypted = encryptSettingValue(plainSecret);
    user.mfa.pending_secret_encrypted = null;
    user.mfa.pending_created_at = null;
    user.mfa.enabled_at = new Date();
    user.mfa.last_totp_step = currentStep;
    user.mfa.recovery_codes = hashedRecoveryEntries;
    await user.save();

    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: (user.role_id as IRole)?.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_MFA_ENABLED',
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
    });

    await AuthSecurityService.createSecurityAlert({
      userId: user._id,
      eventType: 'MFA_ENABLED',
      severity: 'info',
      title: 'Two-factor authentication enabled',
      description: `TOTP MFA was activated for your account from ${ipAddress}.`,
      ipAddress,
      userAgent,
    });

    return {
      enabled: true,
      recovery_codes: plainRecoveryCodes,
      recovery_codes_remaining: plainRecoveryCodes.length,
    };
  }

  /**
   * Verifies current TOTP code or password for sensitive MFA changes.
   */
  private static async assertUserVerification(
    user: any,
    verification: { code?: string; totp_code?: string; recovery_code?: string; password?: string }
  ): Promise<void> {
    // Enforce account lockout before verifying sensitive MFA changes
    if (user.security?.lockout_until && new Date(user.security.lockout_until) > new Date()) {
      const remainingSeconds = Math.ceil((new Date(user.security.lockout_until).getTime() - Date.now()) / 1000);
      throw ApiError.locked(
        `Account is temporarily locked. Try again in ${remainingSeconds} seconds.`,
        'ACCOUNT_LOCKED'
      );
    }

    const totpCode = verification.code || verification.totp_code;
    if (totpCode) {
      const clean = String(totpCode).replace(/\s+/g, '');
      if (/^\d{6}$/.test(clean) && user.mfa?.secret_encrypted) {
        const secret = decryptSettingValue(user.mfa.secret_encrypted);
        const totp = createTotpInstance(secret, user.email || user.username);
        const delta = totp.validate({ token: clean, window: 1 });
        if (delta !== null) {
          const currentStep = Math.floor(Date.now() / 1000 / 30) + delta;
          if (user.mfa.last_totp_step === currentStep) {
            throw ApiError.unauthorized(
              'This authenticator code has already been used. Wait for the next 30-second code.',
              'INVALID_MFA_CODE'
            );
          }
          await User.updateOne(
            { _id: user._id },
            { $set: { 'mfa.last_totp_step': currentStep, 'security.failed_login_attempts': 0 } }
          );
          user.mfa.last_totp_step = currentStep;
          return;
        }
      }
      await User.updateOne({ _id: user._id }, { $inc: { 'security.failed_login_attempts': 1 } });
      throw ApiError.unauthorized('Invalid authenticator code', 'INVALID_MFA_CODE');
    }

    if (verification.recovery_code) {
      const normalized = normalizeRecoveryCode(verification.recovery_code);
      if (normalized.length >= 8) {
        const candidateHash = hashToken(normalized);
        const matched = (user.mfa?.recovery_codes || []).find(
          (entry: any) => !entry.used_at && timingSafeEqualStrings(entry.code_hash, candidateHash)
        );
        if (matched) {
          const consumed = await User.findOneAndUpdate(
            {
              _id: user._id,
              'mfa.recovery_codes': {
                $elemMatch: { code_hash: matched.code_hash, used_at: null },
              },
            },
            {
              $set: {
                'mfa.recovery_codes.$.used_at': new Date(),
                'security.failed_login_attempts': 0,
              },
            }
          );
          if (consumed) {
            return;
          }
        }
      }
      await User.updateOne({ _id: user._id }, { $inc: { 'security.failed_login_attempts': 1 } });
      throw ApiError.unauthorized('Invalid or already used recovery code', 'INVALID_MFA_CODE');
    }

    if (verification.password && user.password_hash) {
      const ok = await verifyPassword(user.password_hash, verification.password);
      if (ok) {
        await User.updateOne({ _id: user._id }, { $set: { 'security.failed_login_attempts': 0 } });
        return;
      }
      await User.updateOne({ _id: user._id }, { $inc: { 'security.failed_login_attempts': 1 } });
      throw ApiError.unauthorized('Current password verification failed', 'INVALID_CREDENTIALS');
    }

    throw ApiError.badRequest(
      'Provide your 6-digit authenticator code, recovery code, or current password to confirm this action',
      'VERIFICATION_REQUIRED'
    );
  }

  /**
   * Disables TOTP MFA after verifying current TOTP code, recovery code, or password.
   * Blocked when organization-wide mfa_enforced policy is enabled (unless adminOverride is set).
   */
  static async disableTotp(
    userId: string,
    verification: { code?: string; totp_code?: string; recovery_code?: string; password?: string },
    ipAddress: string,
    userAgent?: string,
    options?: { adminOverride?: boolean }
  ) {
    const mfaEnforced = await getSettingBoolean('mfa_enforced', false);
    if (mfaEnforced && !options?.adminOverride) {
      throw ApiError.forbidden(
        'Two-factor authentication cannot be disabled while organization-wide MFA enforcement is enabled.',
        'MFA_ENFORCED_POLICY'
      );
    }

    const user = await User.findById(userId)
      .select('+password_hash +mfa.secret_encrypted +mfa.recovery_codes')
      .populate<{ role_id: IRole }>('role_id');
    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    if (!user.mfa?.enabled) {
      throw ApiError.badRequest('Two-factor authentication is not currently enabled');
    }

    await this.assertUserVerification(user, verification);

    user.mfa.enabled = false;
    user.mfa.secret_encrypted = null;
    user.mfa.pending_secret_encrypted = null;
    user.mfa.pending_created_at = null;
    user.mfa.enabled_at = null;
    user.mfa.last_totp_step = null;
    user.mfa.recovery_codes = [];
    await user.save();

    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: (user.role_id as IRole)?.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_MFA_DISABLED',
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
    });

    await AuthSecurityService.createSecurityAlert({
      userId: user._id,
      eventType: 'MFA_DISABLED',
      severity: 'high',
      title: 'Two-factor authentication disabled',
      description: `TOTP MFA was disabled on your account from ${ipAddress}.`,
      ipAddress,
      userAgent,
    });

    return { enabled: false };
  }

  /**
   * Generates a fresh set of single-use recovery codes, invalidating all prior codes.
   */
  static async regenerateRecoveryCodes(
    userId: string,
    verification: { code?: string; totp_code?: string; recovery_code?: string; password?: string },
    ipAddress: string,
    userAgent?: string
  ) {
    const user = await User.findById(userId)
      .select('+password_hash +mfa.secret_encrypted +mfa.recovery_codes')
      .populate<{ role_id: IRole }>('role_id');
    if (!user) {
      throw ApiError.notFound('User not found', 'RESOURCE_NOT_FOUND');
    }

    if (!user.mfa?.enabled) {
      throw ApiError.badRequest('Enable two-factor authentication before generating recovery codes');
    }

    await this.assertUserVerification(user, verification);

    const plainRecoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      generateReadableRecoveryCode()
    );
    user.mfa.recovery_codes = plainRecoveryCodes.map((code) => ({
      code_hash: hashToken(normalizeRecoveryCode(code)),
      used_at: null,
    }));
    await user.save();

    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: (user.role_id as IRole)?.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: 'AUTH_MFA_RECOVERY_REGENERATED',
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
    });

    await AuthSecurityService.createSecurityAlert({
      userId: user._id,
      eventType: 'RECOVERY_CODES_REGENERATED',
      severity: 'warning',
      title: 'MFA recovery codes regenerated',
      description: `A new batch of recovery codes was generated from ${ipAddress}. Previous codes are invalid.`,
      ipAddress,
      userAgent,
    });

    return {
      recovery_codes: plainRecoveryCodes,
      recovery_codes_remaining: plainRecoveryCodes.length,
    };
  }

  /**
   * Creates a short-lived single-use MFA login challenge for a user whose credentials succeeded.
   */
  static async createLoginChallenge(params: {
    userId: string;
    username: string;
    email: string;
    roleName?: string;
    rememberMe: boolean;
    authSource: 'password' | 'oauth';
    oauthProvider?: string;
    ipAddress: string;
    userAgent?: string;
  }) {
    const challengeId = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 5 * 60_000); // 5 minutes

    await MfaChallenge.create({
      challenge_id: challengeId,
      user_id: params.userId,
      remember_me: params.rememberMe,
      auth_source: params.authSource,
      oauth_provider: params.oauthProvider || null,
      attempts: 0,
      max_attempts: 5,
      is_consumed: false,
      ip_address: params.ipAddress,
      user_agent: params.userAgent || 'Unknown',
      expires_at: expiresAt,
    });

    await AuthSecurityService.recordLoginActivityAndEvaluate({
      userId: params.userId,
      username: params.username,
      email: params.email,
      role: params.roleName,
      eventType: 'MFA_CHALLENGE',
      status: 'CHALLENGE',
      authMethod: params.authSource === 'oauth' ? 'oauth' : 'password',
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      mfaToken: challengeId,
      expiresIn: 300,
    };
  }

  /**
   * Verifies a 6-digit TOTP code or single-use recovery code against an active MFA login challenge.
   */
  static async verifyLoginChallenge(params: {
    mfaToken: string;
    code: string;
    mode: 'totp' | 'recovery_code';
    ipAddress: string;
    userAgent?: string;
  }) {
    const challenge = await MfaChallenge.findOne({ challenge_id: params.mfaToken });
    if (!challenge) {
      throw ApiError.unauthorized('MFA verification session not found or expired. Please sign in again.', 'MFA_CHALLENGE_EXPIRED');
    }

    if (challenge.is_consumed) {
      throw ApiError.unauthorized('MFA challenge has already been used. Please sign in again.', 'MFA_CHALLENGE_EXPIRED');
    }

    if (challenge.expires_at <= new Date()) {
      challenge.is_consumed = true;
      await challenge.save();
      throw ApiError.unauthorized('OTP verification window expired. Please sign in again.', 'MFA_CHALLENGE_EXPIRED');
    }

    if (challenge.attempts >= challenge.max_attempts) {
      challenge.is_consumed = true;
      await challenge.save();
      throw new ApiError(
        429,
        'MFA_MAX_ATTEMPTS',
        'Maximum OTP verification attempts exceeded. Please sign in again.'
      );
    }

    const user = await User.findById(challenge.user_id)
      .select('+mfa.secret_encrypted +mfa.recovery_codes')
      .populate<{ role_id: IRole }>('role_id');

    if (!user || user.status !== 'ACTIVE' || !user.mfa?.enabled || !user.mfa.secret_encrypted) {
      throw ApiError.unauthorized('MFA challenge cannot be completed for this account.', 'INVALID_CREDENTIALS');
    }

    const role = user.role_id as IRole;

    if (params.mode === 'totp') {
      const cleanCode = String(params.code || '').replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanCode)) {
        throw ApiError.badRequest('Enter a 6-digit authenticator code.', 'INVALID_MFA_CODE');
      }

      const plainSecret = decryptSettingValue(user.mfa.secret_encrypted);
      const totp = createTotpInstance(plainSecret, user.email || user.username);
      const delta = totp.validate({ token: cleanCode, window: 1 });

      const currentStep = delta !== null ? Math.floor(Date.now() / 1000 / 30) + delta : null;
      const isReplay = currentStep !== null && user.mfa.last_totp_step === currentStep;

      if (delta === null || isReplay) {
        const updatedChallenge = await MfaChallenge.findOneAndUpdate(
          { _id: challenge._id, is_consumed: false },
          { $inc: { attempts: 1 } },
          { new: true }
        );
        const attemptsUsed = updatedChallenge?.attempts || challenge.attempts + 1;
        if (attemptsUsed >= challenge.max_attempts) {
          await MfaChallenge.updateOne({ _id: challenge._id }, { $set: { is_consumed: true } });
        }

        await recordAudit({
          actor: {
            user_id: user._id,
            username: user.username,
            role: role?.name,
            ip_address: params.ipAddress,
            user_agent: params.userAgent,
          },
          action: 'AUTH_MFA_FAILURE',
          target_resource: { collection_name: 'users', resource_id: user._id.toString() },
          status: 'FAILURE',
          metadata: { mode: 'totp', replay: isReplay, attempts: attemptsUsed },
        });

        await AuthSecurityService.recordLoginActivityAndEvaluate({
          userId: user._id,
          username: user.username,
          email: user.email,
          role: role?.name,
          eventType: 'MFA_FAILURE',
          status: 'FAILURE',
          authMethod: 'totp',
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          failureReason: isReplay ? 'TOTP code already used' : 'Invalid authenticator code',
        });

        throw ApiError.unauthorized(
          isReplay
            ? 'This authenticator code has already been used. Wait for the next 30-second code.'
            : 'Invalid authenticator code. Please verify and try again.',
          'INVALID_MFA_CODE'
        );
      }

      // Atomically consume challenge before issuing session
      const consumed = await MfaChallenge.findOneAndUpdate(
        { _id: challenge._id, is_consumed: false },
        { $set: { is_consumed: true } },
        { new: true }
      );
      if (!consumed) {
        throw ApiError.unauthorized('MFA challenge has already been consumed.', 'MFA_CHALLENGE_EXPIRED');
      }

      user.mfa.last_totp_step = currentStep;
      await user.save();

      return {
        user,
        rememberMe: challenge.remember_me,
        authMethod: 'mfa_totp' as const,
      };
    } else {
      // Recovery code path
      const normalized = normalizeRecoveryCode(params.code || '');
      if (normalized.length < 8) {
        throw ApiError.badRequest('Enter a valid MFA recovery code.', 'INVALID_MFA_CODE');
      }

      const candidateHash = hashToken(normalized);
      const matchIndex = (user.mfa.recovery_codes || []).findIndex(
        (entry) => !entry.used_at && timingSafeEqualStrings(entry.code_hash, candidateHash)
      );

      if (matchIndex === -1) {
        const updatedChallenge = await MfaChallenge.findOneAndUpdate(
          { _id: challenge._id, is_consumed: false },
          { $inc: { attempts: 1 } },
          { new: true }
        );
        const attemptsUsed = updatedChallenge?.attempts || challenge.attempts + 1;
        if (attemptsUsed >= challenge.max_attempts) {
          await MfaChallenge.updateOne({ _id: challenge._id }, { $set: { is_consumed: true } });
        }

        await recordAudit({
          actor: {
            user_id: user._id,
            username: user.username,
            role: role?.name,
            ip_address: params.ipAddress,
            user_agent: params.userAgent,
          },
          action: 'AUTH_MFA_FAILURE',
          target_resource: { collection_name: 'users', resource_id: user._id.toString() },
          status: 'FAILURE',
          metadata: { mode: 'recovery_code', attempts: attemptsUsed },
        });

        await AuthSecurityService.recordLoginActivityAndEvaluate({
          userId: user._id,
          username: user.username,
          email: user.email,
          role: role?.name,
          eventType: 'MFA_FAILURE',
          status: 'FAILURE',
          authMethod: 'recovery_code',
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          failureReason: 'Invalid or already used recovery code',
        });

        throw ApiError.unauthorized(
          'Invalid or already used recovery code.',
          'INVALID_MFA_CODE'
        );
      }

      const matchedCodeHash = user.mfa.recovery_codes[matchIndex].code_hash;
      // Atomically mark the specific unused recovery code as used to prevent concurrent double-use
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,
          'mfa.recovery_codes': {
            $elemMatch: { code_hash: matchedCodeHash, used_at: null },
          },
        },
        { $set: { 'mfa.recovery_codes.$.used_at': new Date() } },
        { new: true }
      ).select('+mfa.recovery_codes');

      if (!updatedUser) {
        throw ApiError.unauthorized(
          'Invalid or already used recovery code.',
          'INVALID_MFA_CODE'
        );
      }

      const consumed = await MfaChallenge.findOneAndUpdate(
        { _id: challenge._id, is_consumed: false },
        { $set: { is_consumed: true } },
        { new: true }
      );
      if (!consumed) {
        throw ApiError.unauthorized('MFA challenge has already been consumed.', 'MFA_CHALLENGE_EXPIRED');
      }

      const remaining = (updatedUser.mfa?.recovery_codes || []).filter((c) => !c.used_at).length;

      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: role?.name,
          ip_address: params.ipAddress,
          user_agent: params.userAgent,
        },
        action: 'AUTH_MFA_RECOVERY_CODE_USED',
        target_resource: { collection_name: 'users', resource_id: user._id.toString() },
        status: 'SUCCESS',
        metadata: { remaining_recovery_codes: remaining },
      });

      await AuthSecurityService.createSecurityAlert({
        userId: user._id,
        eventType: 'RECOVERY_CODE_USED',
        severity: 'high',
        title: 'MFA recovery code used for sign-in',
        description: `A single-use recovery code was used from ${params.ipAddress}. ${remaining} recovery code(s) remaining.`,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });

      return {
        user,
        rememberMe: challenge.remember_me,
        authMethod: 'mfa_recovery' as const,
      };
    }
  }
}
