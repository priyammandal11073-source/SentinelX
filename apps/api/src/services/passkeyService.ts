import crypto from 'crypto';
import { Request } from 'express';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { Types } from 'mongoose';
import { User } from '../models/User.js';
import { IRole } from '../models/Role.js';
import { PasskeyCredential } from '../models/PasskeyCredential.js';
import { WebAuthnChallenge } from '../models/WebAuthnChallenge.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { AuthSecurityService } from './authSecurityService.js';

function getAllowedWebAuthnOrigins(req: Request): string[] {
  const origins = new Set<string>();

  const addOriginList = (raw?: string) => {
    if (!raw) return;
    for (const entry of raw.split(',')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // ignore invalid URL
      }
    }
  };

  addOriginList(env.WEBAUTHN_ORIGIN);
  addOriginList(env.CORS_ORIGIN);
  addOriginList(env.OAUTH_FRONTEND_REDIRECT_URL);

  if (env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:5174');
    origins.add('http://127.0.0.1:5174');
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }

  const reqOrigin = req.headers.origin;
  if (typeof reqOrigin === 'string' && reqOrigin) {
    try {
      const parsed = new URL(reqOrigin);
      if (
        origins.has(parsed.origin) ||
        (env.NODE_ENV !== 'production' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
      ) {
        origins.add(parsed.origin);
      }
    } catch {
      // ignore
    }
  }

  return Array.from(origins);
}

function resolveRpConfig(req: Request): { rpID: string; expectedOrigins: string[]; rpName: string } {
  const expectedOrigins = getAllowedWebAuthnOrigins(req);

  const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (reqOrigin) {
    try {
      const parsedOrigin = new URL(reqOrigin).origin;
      if (!expectedOrigins.includes(parsedOrigin)) {
        throw ApiError.forbidden('WebAuthn origin is not authorized for this SentinelX enclave', 'WEBAUTHN_ORIGIN_INVALID');
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
    }
  }

  let rpID = env.WEBAUTHN_RP_ID?.trim() || '';
  if (!rpID) {
    // Prefer validated frontend origin hostname, then Express trust-proxy-aware req.hostname (never raw X-Forwarded-Host)
    if (reqOrigin) {
      try {
        rpID = new URL(reqOrigin).hostname;
      } catch {
        // fallback below
      }
    }
    if (!rpID && req.hostname) {
      rpID = req.hostname.split(':')[0].trim();
    }
    if (!rpID) {
      rpID = 'localhost';
    }
  }

  return {
    rpID,
    expectedOrigins,
    rpName: env.WEBAUTHN_RP_NAME || 'SentinelX SOC',
  };
}

export class PasskeyService {
  /**
   * Lists active (non-revoked) passkeys for the authenticated user.
   */
  static async listPasskeys(userId: string) {
    const docs = await PasskeyCredential.find({
      user_id: new Types.ObjectId(userId),
      is_revoked: false,
    })
      .sort({ created_at: -1 })
      .lean();

    return docs.map((d) => ({
      id: d._id.toString(),
      credential_id: d.credential_id,
      name: d.name,
      device_type: d.device_type,
      backed_up: d.backed_up,
      transports: d.transports || [],
      created_at: d.created_at,
      last_used_at: d.last_used_at || null,
    }));
  }

  /**
   * Generates WebAuthn registration options and persists a server-side challenge.
   */
  static async generateRegistrationOptionsForUser(userId: string, req: Request) {
    const user = await User.findById(userId);
    if (!user || user.status !== 'ACTIVE') {
      throw ApiError.unauthorized('Active operator account required', 'AUTH_REQUIRED');
    }

    const { rpID, expectedOrigins, rpName } = resolveRpConfig(req);
    const existingCreds = await PasskeyCredential.find({
      user_id: user._id,
      is_revoked: false,
    }).lean();

    const displayName =
      `${user.profile?.first_name || ''} ${user.profile?.last_name || ''}`.trim() ||
      user.username;

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: user.email || user.username,
      userDisplayName: displayName,
      userID: new Uint8Array(Buffer.from(user._id.toString(), 'utf8')),
      attestationType: 'none',
      excludeCredentials: existingCreds.map((c) => ({
        id: c.credential_id,
        transports: c.transports as any,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'required',
      },
    });

    const challengeToken = crypto.randomBytes(32).toString('hex');
    await WebAuthnChallenge.create({
      challenge_token: challengeToken,
      challenge: options.challenge,
      type: 'registration',
      user_id: user._id,
      remember_me: true,
      rp_id: rpID,
      origin: expectedOrigins.join(','),
      is_consumed: false,
      expires_at: new Date(Date.now() + 5 * 60_000),
    });

    return {
      options,
      challenge_token: challengeToken,
    };
  }

  /**
   * Verifies WebAuthn registration response and stores the credential.
   */
  static async verifyRegistrationForUser(params: {
    userId: string;
    challengeToken: string;
    response: RegistrationResponseJSON;
    name?: string;
    req: Request;
    ipAddress: string;
    userAgent?: string;
  }) {
    const challengeDoc = await WebAuthnChallenge.findOneAndUpdate(
      {
        challenge_token: params.challengeToken,
        type: 'registration',
        user_id: new Types.ObjectId(params.userId),
        is_consumed: false,
        expires_at: { $gt: new Date() },
      },
      { $set: { is_consumed: true } },
      { new: false }
    );

    if (!challengeDoc) {
      throw ApiError.badRequest(
        'Passkey registration challenge expired or invalid. Please try again.',
        'WEBAUTHN_CHALLENGE_INVALID'
      );
    }

    const expectedOrigins = Array.from(
      new Set([
        ...challengeDoc.origin.split(',').filter(Boolean),
        ...getAllowedWebAuthnOrigins(params.req),
      ])
    );

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response: params.response,
        expectedChallenge: challengeDoc.challenge,
        expectedOrigin: expectedOrigins,
        expectedRPID: challengeDoc.rp_id,
        requireUserVerification: true,
      });
    } catch (err: any) {
      throw ApiError.badRequest(
        err?.message || 'Passkey registration verification failed',
        'WEBAUTHN_VERIFICATION_FAILED'
      );
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw ApiError.badRequest('Passkey attestation could not be verified', 'WEBAUTHN_VERIFICATION_FAILED');
    }

    const { credential, credentialDeviceType, credentialBackedUp, aaguid } =
      verification.registrationInfo;

    const existing = await PasskeyCredential.findOne({ credential_id: credential.id });
    if (existing && !existing.is_revoked) {
      throw ApiError.conflict('This passkey is already registered', 'PASSKEY_ALREADY_REGISTERED');
    }

    const cleanName =
      (params.name || '').trim().slice(0, 80) ||
      (credentialDeviceType === 'multiDevice' ? 'Synced Passkey' : 'Device Security Key');

    let saved;
    if (existing && existing.is_revoked) {
      // Reactivate previously revoked credential in-place to avoid E11000 duplicate credential_id crash
      existing.user_id = new Types.ObjectId(params.userId);
      existing.public_key = Buffer.from(credential.publicKey).toString('base64url');
      existing.counter = credential.counter;
      existing.device_type = credentialDeviceType;
      existing.backed_up = credentialBackedUp;
      existing.transports = credential.transports || [];
      existing.aaguid = aaguid || '';
      existing.name = cleanName;
      existing.is_revoked = false;
      existing.revoked_at = null;
      existing.last_used_at = null;
      saved = await existing.save();
    } else {
      saved = await PasskeyCredential.create({
        user_id: new Types.ObjectId(params.userId),
        credential_id: credential.id,
        public_key: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        device_type: credentialDeviceType,
        backed_up: credentialBackedUp,
        transports: credential.transports || [],
        aaguid: aaguid || '',
        name: cleanName,
        is_revoked: false,
      });
    }

    const user = await User.findById(params.userId).populate<{ role_id: IRole }>('role_id');
    if (user) {
      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: params.ipAddress,
          user_agent: params.userAgent,
        },
        action: 'AUTH_PASSKEY_REGISTERED',
        target_resource: { collection_name: 'passkey_credentials', resource_id: saved._id.toString() },
        status: 'SUCCESS',
        metadata: {
          name: cleanName,
          device_type: credentialDeviceType,
          backed_up: credentialBackedUp,
        },
      });

      await AuthSecurityService.createSecurityAlert({
        userId: user._id,
        eventType: 'PASSKEY_REGISTERED',
        severity: 'info',
        title: 'New passkey registered',
        description: `Passkey "${cleanName}" was added to your account from ${params.ipAddress}.`,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      });
    }

    return {
      id: saved._id.toString(),
      credential_id: saved.credential_id,
      name: saved.name,
      device_type: saved.device_type,
      backed_up: saved.backed_up,
      transports: saved.transports,
      created_at: saved.created_at,
      last_used_at: saved.last_used_at,
    };
  }

  /**
   * Revokes a registered passkey owned by the user.
   */
  static async revokePasskey(
    userId: string,
    passkeyId: string,
    ipAddress: string,
    userAgent?: string
  ) {
    if (!Types.ObjectId.isValid(passkeyId)) {
      throw ApiError.badRequest('Invalid passkey identifier');
    }

    const cred = await PasskeyCredential.findOneAndUpdate(
      {
        _id: new Types.ObjectId(passkeyId),
        user_id: new Types.ObjectId(userId),
        is_revoked: false,
      },
      {
        $set: {
          is_revoked: true,
          revoked_at: new Date(),
        },
      },
      { new: true }
    );

    if (!cred) {
      throw ApiError.notFound('Passkey not found or already revoked');
    }

    const user = await User.findById(userId).populate<{ role_id: IRole }>('role_id');
    if (user) {
      await recordAudit({
        actor: {
          user_id: user._id,
          username: user.username,
          role: (user.role_id as IRole)?.name,
          ip_address: ipAddress,
          user_agent: userAgent,
        },
        action: 'AUTH_PASSKEY_REVOKED',
        target_resource: { collection_name: 'passkey_credentials', resource_id: cred._id.toString() },
        status: 'SUCCESS',
        metadata: { name: cred.name },
      });

      await AuthSecurityService.createSecurityAlert({
        userId: user._id,
        eventType: 'PASSKEY_REVOKED',
        severity: 'warning',
        title: 'Passkey removed',
        description: `Passkey "${cred.name}" was revoked from ${ipAddress}.`,
        ipAddress,
        userAgent,
      });
    }

    return { revoked: true, id: cred._id.toString() };
  }

  /**
   * Generates WebAuthn authentication options (supports both identifier-scoped and discoverable passkeys).
   */
  static async generateAuthenticationOptionsForLogin(params: {
    usernameOrEmail?: string;
    rememberMe?: boolean;
    req: Request;
  }) {
    const { rpID, expectedOrigins } = resolveRpConfig(params.req);

    let allowCredentials: Array<{ id: string; transports?: any }> | undefined = undefined;
    let resolvedUserId: Types.ObjectId | null = null;

    if (params.usernameOrEmail && params.usernameOrEmail.trim()) {
      const identifier = params.usernameOrEmail.trim().toLowerCase();
      const user = await User.findOne({
        $or: [{ username: identifier }, { email: identifier }],
        status: 'ACTIVE',
      });
      if (user) {
        resolvedUserId = user._id;
        const creds = await PasskeyCredential.find({
          user_id: user._id,
          is_revoked: false,
        }).lean();
        if (creds.length > 0) {
          allowCredentials = creds.map((c) => ({
            id: c.credential_id,
            transports: c.transports as any,
          }));
        }
      }
    }

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials,
      userVerification: 'required',
    });

    const challengeToken = crypto.randomBytes(32).toString('hex');
    await WebAuthnChallenge.create({
      challenge_token: challengeToken,
      challenge: options.challenge,
      type: 'authentication',
      user_id: resolvedUserId,
      remember_me: params.rememberMe !== false,
      rp_id: rpID,
      origin: expectedOrigins.join(','),
      is_consumed: false,
      expires_at: new Date(Date.now() + 5 * 60_000),
    });

    return {
      options,
      challenge_token: challengeToken,
    };
  }

  /**
   * Verifies a WebAuthn assertion response and resolves the authenticated user.
   */
  static async verifyAuthenticationForLogin(params: {
    challengeToken: string;
    response: AuthenticationResponseJSON;
    req: Request;
    ipAddress: string;
    userAgent?: string;
  }) {
    const challengeDoc = await WebAuthnChallenge.findOneAndUpdate(
      {
        challenge_token: params.challengeToken,
        type: 'authentication',
        is_consumed: false,
        expires_at: { $gt: new Date() },
      },
      { $set: { is_consumed: true } },
      { new: false }
    );

    if (!challengeDoc) {
      throw ApiError.unauthorized(
        'Passkey authentication challenge expired or invalid. Please retry.',
        'WEBAUTHN_CHALLENGE_INVALID'
      );
    }

    const cred = await PasskeyCredential.findOne({
      credential_id: params.response.id,
      is_revoked: false,
    });

    if (!cred) {
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        username: 'PASSKEY_UNKNOWN',
        eventType: 'PASSKEY_FAILURE',
        status: 'FAILURE',
        authMethod: 'passkey',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        failureReason: 'Passkey credential not recognized or revoked',
      });
      throw ApiError.unauthorized(
        'No active SentinelX operator passkey matches this credential.',
        'PASSKEY_NOT_FOUND'
      );
    }

    if (challengeDoc.user_id && cred.user_id.toString() !== challengeDoc.user_id.toString()) {
      throw ApiError.unauthorized('Passkey credential does not match requested operator.', 'PASSKEY_VERIFICATION_FAILED');
    }

    const user = await User.findById(cred.user_id).populate<{ role_id: IRole }>('role_id');
    if (!user) {
      throw ApiError.unauthorized('Operator account not found', 'INVALID_CREDENTIALS');
    }

    if (user.security?.lockout_until && user.security.lockout_until > new Date()) {
      const remainingSeconds = Math.ceil((user.security.lockout_until.getTime() - Date.now()) / 1000);
      throw ApiError.locked(
        `Account is locked due to excessive failed attempts. Try again in ${remainingSeconds} seconds.`,
        'ACCOUNT_LOCKED'
      );
    }

    if (user.status !== 'ACTIVE') {
      throw ApiError.unauthorized('Invalid operator credentials or account restricted', 'INVALID_CREDENTIALS');
    }

    const expectedOrigins = Array.from(
      new Set([
        ...challengeDoc.origin.split(',').filter(Boolean),
        ...getAllowedWebAuthnOrigins(params.req),
      ])
    );

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response: params.response,
        expectedChallenge: challengeDoc.challenge,
        expectedOrigin: expectedOrigins,
        expectedRPID: challengeDoc.rp_id,
        credential: {
          id: cred.credential_id,
          publicKey: new Uint8Array(Buffer.from(cred.public_key, 'base64url')),
          counter: cred.counter,
          transports: cred.transports as any,
        },
        requireUserVerification: true,
      });
    } catch (err: any) {
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: 'PASSKEY_FAILURE',
        status: 'FAILURE',
        authMethod: 'passkey',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        failureReason: err?.message || 'Passkey signature verification failed',
      });
      throw ApiError.unauthorized('Passkey verification failed', 'PASSKEY_VERIFICATION_FAILED');
    }

    if (!verification.verified) {
      await AuthSecurityService.recordLoginActivityAndEvaluate({
        userId: user._id,
        username: user.username,
        email: user.email,
        role: (user.role_id as IRole)?.name,
        eventType: 'PASSKEY_FAILURE',
        status: 'FAILURE',
        authMethod: 'passkey',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        failureReason: 'Cryptographic assertion invalid',
      });
      throw ApiError.unauthorized('Passkey signature verification failed', 'PASSKEY_VERIFICATION_FAILED');
    }

    cred.counter = verification.authenticationInfo.newCounter;
    cred.last_used_at = new Date();
    await cred.save();

    // Reset failed login counter & lockout upon successful passkey authentication
    if (user.security && (user.security.failed_login_attempts > 0 || user.security.lockout_until)) {
      await User.updateOne(
        { _id: user._id },
        { $set: { 'security.failed_login_attempts': 0 }, $unset: { 'security.lockout_until': '' } }
      );
      user.security.failed_login_attempts = 0;
      user.security.lockout_until = undefined;
    }

    return {
      user,
      rememberMe: challengeDoc.remember_me !== false,
    };
  }
}
