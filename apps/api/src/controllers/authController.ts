import crypto from 'crypto';
import mongoose from 'mongoose';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/authService.js';
import { OAuthService, OAuthProviderName } from '../services/oauthService.js';
import { MfaService } from '../services/mfaService.js';
import { PasskeyService } from '../services/passkeyService.js';
import { AuthSecurityService } from '../services/authSecurityService.js';
import { getPublicPlatformConfig } from '../services/settingsRuntimeService.js';
import { extractClientIp } from '../utils/userAgent.js';
import { verifyAccessToken } from '../utils/token.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const SESSION_HINT_COOKIE_NAME = 'sx_has_session';
const OAUTH_STATE_COOKIE_NAME = 'oauth_state';

function isHttpsRequest(req?: Request): boolean {
  if (!req) return env.NODE_ENV === 'production';
  // Rely on Express's trust-proxy-aware req.secure rather than raw spoofable X-Forwarded-Proto
  return Boolean(req.secure);
}

function getCookieOptions(rememberMe = true, req?: Request) {
  const isSecure =
    env.NODE_ENV === 'production' ? !env.ALLOW_INSECURE_DEV_SECRETS : isHttpsRequest(req);
  const base: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'strict' | 'lax';
    path: string;
    maxAge?: number;
  } = {
    httpOnly: true,
    secure: isSecure,
    sameSite: (isSecure ? 'strict' : 'lax') as 'strict' | 'lax',
    path: '/api/v1/auth',
  };

  if (rememberMe) {
    base.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
  }

  return base;
}

/**
 * Sets the HttpOnly refresh token cookie plus a lightweight non-HttpOnly
 * presence hint cookie so the SPA avoids firing guaranteed-401 refresh calls
 * on unauthenticated public page loads.
 */
function setRefreshCookies(res: Response, refreshToken: string, rememberMe = true): void {
  const opts = getCookieOptions(rememberMe, res.req as Request | undefined);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, opts);
  res.cookie(SESSION_HINT_COOKIE_NAME, '1', {
    httpOnly: false,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: '/',
    ...(opts.maxAge ? { maxAge: opts.maxAge } : {}),
  });
}

function clearRefreshCookies(res: Response): void {
  const opts = getCookieOptions(false, res.req as Request | undefined);
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: '/api/v1/auth',
  });
  res.clearCookie(SESSION_HINT_COOKIE_NAME, {
    httpOnly: false,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: '/',
  });
}

function getOAuthStateCookieOptions(provider?: OAuthProviderName, req?: Request) {
  const isSecure =
    env.NODE_ENV === 'production' ? !env.ALLOW_INSECURE_DEV_SECRETS : isHttpsRequest(req);
  const sameSite: 'none' | 'lax' = provider === 'apple' && isSecure ? 'none' : 'lax';
  return {
    httpOnly: true,
    secure: isSecure,
    sameSite,
    path: '/api/v1/auth/oauth',
    maxAge: 10 * 60 * 1000, // 10 minutes
  };
}

function clearOAuthStateCookie(res: Response, provider?: OAuthProviderName): void {
  const opts = getOAuthStateCookieOptions(provider, res.req as Request | undefined);
  res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: '/api/v1/auth/oauth',
  });
}

function sanitizeOAuthRedirectError(err: any): string {
  const genericMessage = 'Authentication with identity provider failed';
  if (
    err?.name === 'MongooseError' ||
    err?.code === 'DATABASE_UNAVAILABLE' ||
    err?.code === 'DATABASE_DISCONNECTED' ||
    err?.statusCode === 503 ||
    mongoose.connection?.readyState !== 1
  ) {
    return 'Security operations database is currently unavailable. Please retry shortly.';
  }
  if (err?.code === 'OAUTH_TOKEN_EXCHANGE_FAILED') {
    return 'Identity provider token exchange failed. Please try again.';
  }
  const rawMessage = typeof err?.message === 'string' ? err.message : '';
  if (!rawMessage) return genericMessage;
  // Strip raw JSON/HTML/stack payloads from upstream provider error bodies
  if (/[{}<>]|\r|\n/.test(rawMessage) || rawMessage.length > 200) {
    return genericMessage;
  }
  return rawMessage.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 160) || genericMessage;
}

function assertTrustedOrigin(req: Request): void {
  const origin = req.headers.origin || req.headers.referer;
  if (!origin) return;

  let originObj: URL;
  try {
    originObj = new URL(origin);
  } catch {
    throw ApiError.forbidden('Cross-Site Request Forgery validation failed', 'CSRF_DETECTED');
  }

  const allowed = env.CORS_ORIGIN.split(',').map((o) => o.trim());
  const isConfiguredAllowed = allowed.some((a) => {
    try {
      return new URL(a).origin === originObj.origin;
    } catch {
      return false;
    }
  });

  if (isConfiguredAllowed) return;

  if (env.NODE_ENV !== 'production') {
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(originObj.origin);
    if (isLocalhost) return;
  }

  throw ApiError.forbidden('Cross-Site Request Forgery validation failed', 'CSRF_DETECTED');
}

function normalizeProviderParam(raw: string): OAuthProviderName {
  const lower = String(raw || '').toLowerCase().trim();
  if (lower === 'entra') return 'microsoft';
  return lower as OAuthProviderName;
}

// Zod validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(1, 'Operator name is required').max(100),
  email: z.string().trim().email('Valid work email is required').max(150),
  password: z.string().min(1, 'Password is required').max(128),
  remember_me: z.boolean().optional(),
});

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username or email is required').max(100),
  password: z.string().min(1, 'Password is required').max(128),
  remember_me: z.boolean().optional(),
});

const mfaVerifySchema = z.object({
  mfa_token: z.string().min(16, 'Invalid MFA challenge token').max(256),
  code: z.string().trim().min(4, 'Verification code is required').max(64),
  mode: z.enum(['totp', 'recovery_code']).default('totp'),
});

const mfaCodeOrPasswordSchema = z.object({
  code: z.string().trim().optional(),
  totp_code: z.string().trim().optional(),
  recovery_code: z.string().trim().optional(),
  password: z.string().optional(),
});

const mfaEnableSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit authenticator code'),
});

const passkeyAuthOptionsSchema = z.object({
  username: z.string().trim().max(100).optional(),
  remember_me: z.boolean().optional(),
});

const passkeyVerifySchema = z.object({
  challenge_token: z.string().min(16).max(256),
  response: z.record(z.string(), z.any()),
  name: z.string().trim().max(80).optional(),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(128).optional().default(''),
  new_password: z.string().min(8).max(128),
});

const recoveryRequestSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or Operator ID is required').max(120),
});

export class AuthController {
  /**
   * POST /api/v1/auth/register
   */
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = registerSchema.safeParse(req.body);
      if (!validation.success) {
        throw ApiError.badRequest(
          'Validation failed',
          'VALIDATION_FAILED',
          validation.error.issues.map((i) => ({ field: i.path.join('.'), issue: i.message }))
        );
      }

      const { name, email, password, remember_me } = validation.data;
      const rememberMe = remember_me !== false;
      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];
      const previousRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      const result = await AuthService.register({
        name,
        email,
        password,
        rememberMe,
        previousRefreshToken,
        ipAddress,
        userAgent,
      });

      // #1 Admin Approval Gate + #3 Email Enumeration Protection:
      // Always return 202 Accepted without setting session cookies.
      res.status(202).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/login
   */
  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = loginSchema.safeParse(req.body);
      if (!validation.success) {
        throw ApiError.badRequest(
          'Validation failed',
          'VALIDATION_FAILED',
          validation.error.issues.map((i) => ({ field: i.path.join('.'), issue: i.message }))
        );
      }

      const { username, password, remember_me } = validation.data;
      const rememberMe = remember_me !== false;
      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];
      const previousRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      const result = await AuthService.login({
        usernameOrEmail: username,
        password,
        rememberMe,
        previousRefreshToken,
        ipAddress,
        userAgent,
      });

      if (result.mfaRequired) {
        res.status(200).json({
          success: true,
          data: {
            mfa_required: true,
            mfa_token: result.mfaToken,
            expires_in: result.expiresIn,
            methods: result.methods,
            user_hint: result.userHint,
          },
        });
        return;
      }

      // Set HttpOnly, SameSite, Secure refresh cookie (respecting rememberMe)
      setRefreshCookies(res, result.refreshToken, result.rememberMe);

      res.status(200).json({
        success: true,
        data: {
          access_token: result.accessToken,
          expires_in: result.expiresIn,
          remember_me: result.rememberMe,
          user: result.user,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/mfa/verify
   */
  static async verifyMfaLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validation = mfaVerifySchema.safeParse(req.body);
      if (!validation.success) {
        throw ApiError.badRequest(
          'Validation failed',
          'VALIDATION_FAILED',
          validation.error.issues.map((i) => ({ field: i.path.join('.'), issue: i.message }))
        );
      }

      const { mfa_token, code, mode } = validation.data;
      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];
      const previousRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      const verified = await MfaService.verifyLoginChallenge({
        mfaToken: mfa_token,
        code,
        mode,
        ipAddress,
        userAgent,
      });

      const session = await AuthService.issueSessionForUser(verified.user, {
        rememberMe: verified.rememberMe,
        authMethod: verified.authMethod,
        ipAddress,
        userAgent,
        previousRefreshToken,
        auditAction: 'AUTH_MFA_LOGIN_SUCCESS',
        auditMetadata: { mode },
      });

      setRefreshCookies(res, session.refreshToken, session.rememberMe);

      res.status(200).json({
        success: true,
        data: {
          access_token: session.accessToken,
          expires_in: session.expiresIn,
          remember_me: session.rememberMe,
          user: session.user,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/refresh
   */
  static async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      assertTrustedOrigin(req);

      const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refresh_token;

      if (!rawRefreshToken) {
        throw ApiError.unauthorized('Refresh token cookie is missing', 'REFRESH_TOKEN_INVALID');
      }

      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];

      const result = await AuthService.refresh(rawRefreshToken, ipAddress, userAgent);

      // Rotate refresh token cookie preserving rememberMe mode
      setRefreshCookies(res, result.refreshToken, result.rememberMe);

      res.status(200).json({
        success: true,
        data: {
          access_token: result.accessToken,
          expires_in: result.expiresIn,
        },
      });
    } catch (err) {
      // If refresh fails, clear cookie
      clearRefreshCookies(res);
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/logout
   */
  static async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      assertTrustedOrigin(req);

      const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refresh_token;
      let currentUserId = req.user?.id;
      let currentSessionId = req.user?.sid;

      // If no refresh token or req.user is present, optionally extract user/session from Bearer token
      if (!rawRefreshToken && (!currentUserId || !currentSessionId)) {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          const bearerToken = authHeader.substring(7).trim();
          if (bearerToken) {
            try {
              const decoded = verifyAccessToken(bearerToken);
              currentUserId = currentUserId || decoded.sub;
              currentSessionId = currentSessionId || decoded.sid;
            } catch {
              // Ignore expired/invalid bearer tokens on logout
            }
          }
        }
      }

      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];

      await AuthService.logout(rawRefreshToken, currentUserId, ipAddress, userAgent, currentSessionId);

      // Clear cookie
      clearRefreshCookies(res);

      res.status(200).json({
        success: true,
        data: {
          message: 'Logged out successfully',
        },
      });
    } catch (err) {
      clearRefreshCookies(res);
      next(err);
    }
  }

  /**
   * GET /api/v1/auth/me
   */
  static async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
      }

      const data = await AuthService.getMe(req.user.id);

      res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/password/change
   */
  static async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
      }
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        throw ApiError.badRequest(
          'Validation failed',
          'VALIDATION_FAILED',
          parsed.error.issues.map((i) => ({ field: i.path.join('.'), issue: i.message }))
        );
      }

      const result = await AuthService.changePassword({
        userId: req.user.id,
        currentPassword: parsed.data.current_password,
        newPassword: parsed.data.new_password,
        currentSessionId: req.user.sid,
        ipAddress: extractClientIp(req),
        userAgent: req.headers['user-agent'],
      });

      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/recovery-request
   */
  static async recoveryRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = recoveryRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw ApiError.badRequest('Email or Operator ID is required', 'VALIDATION_FAILED');
      }

      const result = await AuthSecurityService.submitPasswordRecoveryRequest(
        parsed.data.identifier,
        extractClientIp(req),
        req.headers['user-agent']
      );

      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/auth/config
   * Returns public platform branding, banner, timezone, format, and policy config.
   */
  static async getPublicConfig(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const config = await getPublicPlatformConfig();
      res.status(200).json({
        success: true,
        data: config,
      });
    } catch (err) {
      next(err);
    }
  }

  // ------------------------------------------------------------------------
  // MFA Management (Authenticated)
  // ------------------------------------------------------------------------

  static async getMfaStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const status = await MfaService.getMfaStatus(req.user.id);
      res.status(200).json({ success: true, data: status });
    } catch (err) {
      next(err);
    }
  }

  static async setupMfa(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const setup = await MfaService.generateTotpSetup(req.user.id);
      res.status(200).json({ success: true, data: setup });
    } catch (err) {
      next(err);
    }
  }

  static async enableMfa(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const parsed = mfaEnableSchema.safeParse(req.body);
      if (!parsed.success) {
        throw ApiError.badRequest(parsed.error.issues[0]?.message || 'Invalid code', 'INVALID_MFA_CODE');
      }
      const data = await MfaService.verifyAndEnableTotp(
        req.user.id,
        parsed.data.code,
        extractClientIp(req),
        req.headers['user-agent']
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async disableMfa(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const parsed = mfaCodeOrPasswordSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw ApiError.badRequest('Invalid verification payload');
      }
      const data = await MfaService.disableTotp(
        req.user.id,
        parsed.data,
        extractClientIp(req),
        req.headers['user-agent']
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async regenerateRecoveryCodes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const parsed = mfaCodeOrPasswordSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw ApiError.badRequest('Invalid verification payload');
      }
      const data = await MfaService.regenerateRecoveryCodes(
        req.user.id,
        parsed.data,
        extractClientIp(req),
        req.headers['user-agent']
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  // ------------------------------------------------------------------------
  // WebAuthn / Passkey Authentication & Management
  // ------------------------------------------------------------------------

  static async listPasskeys(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const passkeys = await PasskeyService.listPasskeys(req.user.id);
      res.status(200).json({ success: true, data: { passkeys } });
    } catch (err) {
      next(err);
    }
  }

  static async passkeyRegisterOptions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const result = await PasskeyService.generateRegistrationOptionsForUser(req.user.id, req);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async passkeyRegisterVerify(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const parsed = passkeyVerifySchema.safeParse(req.body);
      if (!parsed.success) {
        throw ApiError.badRequest('Invalid passkey registration payload', 'VALIDATION_FAILED');
      }

      const saved = await PasskeyService.verifyRegistrationForUser({
        userId: req.user.id,
        challengeToken: parsed.data.challenge_token,
        response: parsed.data.response as any,
        name: parsed.data.name,
        req,
        ipAddress: extractClientIp(req),
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({ success: true, data: { passkey: saved } });
    } catch (err) {
      next(err);
    }
  }

  static async revokePasskey(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const passkeyId = String(req.params.id || '');
      const result = await PasskeyService.revokePasskey(
        req.user.id,
        passkeyId,
        extractClientIp(req),
        req.headers['user-agent']
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async passkeyAuthOptions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = passkeyAuthOptionsSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw ApiError.badRequest('Invalid passkey authentication options request', 'VALIDATION_FAILED');
      }
      const result = await PasskeyService.generateAuthenticationOptionsForLogin({
        usernameOrEmail: parsed.data.username,
        rememberMe: parsed.data.remember_me !== false,
        req,
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async passkeyAuthVerify(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = passkeyVerifySchema.safeParse(req.body);
      if (!parsed.success) {
        throw ApiError.badRequest('Invalid passkey assertion payload', 'VALIDATION_FAILED');
      }

      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];
      const previousRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      const verified = await PasskeyService.verifyAuthenticationForLogin({
        challengeToken: parsed.data.challenge_token,
        response: parsed.data.response as any,
        req,
        ipAddress,
        userAgent,
      });

      const session = await AuthService.issueSessionForUser(verified.user, {
        rememberMe: verified.rememberMe,
        authMethod: 'passkey',
        ipAddress,
        userAgent,
        previousRefreshToken,
        auditAction: 'AUTH_PASSKEY_LOGIN_SUCCESS',
      });

      setRefreshCookies(res, session.refreshToken, session.rememberMe);

      res.status(200).json({
        success: true,
        data: {
          access_token: session.accessToken,
          expires_in: session.expiresIn,
          remember_me: session.rememberMe,
          user: session.user,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  // ------------------------------------------------------------------------
  // Active Sessions, Login History & Security Alerts (Authenticated)
  // ------------------------------------------------------------------------

  static async listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const sessions = await AuthSecurityService.listUserSessions(req.user.id, req.user.sid);
      res.status(200).json({ success: true, data: { sessions } });
    } catch (err) {
      next(err);
    }
  }

  static async revokeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const sessionId = String(req.params.sessionId || '');
      const result = await AuthSecurityService.revokeUserSession(
        req.user.id,
        sessionId,
        extractClientIp(req),
        req.headers['user-agent']
      );
      if (req.user.sid && req.user.sid === sessionId) {
        clearRefreshCookies(res);
      }
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async revokeOtherSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const result = await AuthSecurityService.revokeOtherSessions(
        req.user.id,
        req.user.sid,
        extractClientIp(req),
        req.headers['user-agent']
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async getLoginActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const activity = await AuthSecurityService.listUserLoginActivity(req.user.id, limit);
      res.status(200).json({ success: true, data: { activity } });
    } catch (err) {
      next(err);
    }
  }

  static async getSecurityAlerts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const data = await AuthSecurityService.listUserSecurityAlerts(req.user.id, limit);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  static async markSecurityAlertRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const updated = await AuthSecurityService.markSecurityAlertRead(
        req.user.id,
        String(req.params.id || '')
      );
      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  static async markAllSecurityAlertsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const result = await AuthSecurityService.markAllSecurityAlertsRead(req.user.id);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  // ------------------------------------------------------------------------
  // OAuth 2.0 / OIDC
  // ------------------------------------------------------------------------

  static async getOAuthProviders(_req: Request, res: Response): Promise<void> {
    const statuses = OAuthService.getProviderStatuses();
    res.status(200).json({
      success: true,
      data: {
        google: { configured: statuses.google },
        github: { configured: statuses.github },
        apple: { configured: statuses.apple },
        microsoft: { configured: statuses.microsoft },
        entra: { configured: statuses.microsoft },
      },
    });
  }

  static async initiateOAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const provider = normalizeProviderParam(String(req.params.provider || ''));
      const rememberMe = req.query.remember !== '0' && req.query.remember !== 'false';
      const sessionId = crypto.randomBytes(32).toString('hex');
      const { authorizationUrl, state } = OAuthService.generateAuthorizationFlow(
        provider,
        sessionId,
        rememberMe
      );

      // Set HttpOnly state cookie binding opaque state token and browser session ID
      res.cookie(OAUTH_STATE_COOKIE_NAME, `${state}:${sessionId}`, getOAuthStateCookieOptions(provider, req));

      res.redirect(authorizationUrl);
    } catch (err) {
      next(err);
    }
  }

  static async handleOAuthCallbackGet(req: Request, res: Response): Promise<void> {
    const provider = normalizeProviderParam(String(req.params.provider || ''));
    const frontendRedirectBase = env.OAUTH_FRONTEND_REDIRECT_URL;
    const rawState = (req.query.state as string) || '';
    let stateConsumed = false;

    try {
      const { code, error: providerError, error_description } = req.query;

      if (providerError) {
        const rawErr = (error_description as string) || (providerError as string);
        const safeErr = sanitizeOAuthRedirectError({ message: rawErr });
        clearOAuthStateCookie(res, provider);
        res.redirect(`${frontendRedirectBase}?oauth_error=${encodeURIComponent(safeErr)}`);
        return;
      }

      if (!code || typeof code !== 'string') {
        throw ApiError.badRequest('Authorization code is missing from OAuth callback', 'OAUTH_CODE_MISSING');
      }

      // CSRF check: Validate state from parameter against session state cookie
      const cookieState = req.cookies?.[OAUTH_STATE_COOKIE_NAME] || '';

      let sessionBinding: string | undefined;
      let expectedStateToken = cookieState;
      if (cookieState.includes(':')) {
        const [cState, cSession] = cookieState.split(':');
        expectedStateToken = cState;
        sessionBinding = cSession;
      }

      // Both state param and cookie are strictly required, and must match exactly
      if (!rawState || !cookieState || rawState !== expectedStateToken) {
        clearOAuthStateCookie(res, provider);
        throw ApiError.unauthorized('OAuth state validation failed: missing, invalid, expired, or CSRF mismatch', 'OAUTH_STATE_INVALID');
      }

      // Clear state cookie once used to prevent replay
      clearOAuthStateCookie(res, provider);

      // Consume server-stored state record (checks expiration, replay, provider, and session binding)
      const stateResult = await OAuthService.consumeStateRecord(rawState, provider, sessionBinding);
      if (!stateResult.isValid) {
        throw ApiError.unauthorized(
          `OAuth state validation failed: ${stateResult.errorReason || 'invalid state'}`,
          'OAUTH_STATE_INVALID'
        );
      }
      stateConsumed = true;

      // Verify authorization code with provider using stored PKCE codeVerifier and nonce
      const profile = await OAuthService.verifyProviderCode(provider, code, {
        codeVerifier: stateResult.codeVerifier,
        nonce: stateResult.nonce,
      });

      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];
      const previousRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      // Process user lookup, linking, or registration
      const session = await OAuthService.processOAuthCallback(
        profile,
        ipAddress,
        userAgent,
        stateResult.rememberMe !== false,
        previousRefreshToken
      );

      if (session.mfaRequired && session.mfaToken) {
        // Use URL fragment (#) so MFA challenge token is never sent in HTTP Referer or server access logs
        res.redirect(
          `${frontendRedirectBase}#oauth=mfa&mfa_token=${encodeURIComponent(session.mfaToken)}&user_hint=${encodeURIComponent(session.user.username)}`
        );
        return;
      }

      // Set HttpOnly refresh token cookie
      setRefreshCookies(res, session.refreshToken, session.rememberMe !== false);

      // Redirect to frontend on successful authentication
      res.redirect(`${frontendRedirectBase}?oauth=success`);
    } catch (err: any) {
      clearOAuthStateCookie(res, provider);
      if (stateConsumed) await OAuthService.invalidateState(rawState);
      const errorMessage = sanitizeOAuthRedirectError(err);
      res.redirect(`${frontendRedirectBase}?oauth_error=${encodeURIComponent(errorMessage)}`);
    }
  }

  static async handleOAuthCallbackPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    const rawState = (req.body?.state || req.query?.state || '') as string;
    let stateConsumed = false;
    try {
      const provider = normalizeProviderParam(String(req.params.provider || ''));
      const code = req.body?.code || req.query?.code;
      const providerError = req.body?.error || req.query?.error;

      if (providerError) {
        throw ApiError.unauthorized(
          `OAuth provider reported an error: ${req.body?.error_description || providerError}`,
          'OAUTH_PROVIDER_ERROR'
        );
      }

      if (!code || typeof code !== 'string') {
        throw ApiError.badRequest('Authorization code is required', 'OAUTH_CODE_MISSING');
      }

      // State token is strictly mandatory to prevent CSRF and replay attacks
      if (!rawState) {
        throw ApiError.badRequest('OAuth state token is required', 'OAUTH_STATE_MISSING');
      }

      // State cookie is strictly required to bind callback to initiating browser session (CSRF defense)
      const cookieState = req.cookies?.[OAUTH_STATE_COOKIE_NAME] || '';
      if (!cookieState) {
        clearOAuthStateCookie(res, provider);
        throw ApiError.unauthorized('OAuth state cookie is missing', 'OAUTH_STATE_INVALID');
      }

      let sessionBinding: string | undefined;
      let expectedStateToken = cookieState;
      if (cookieState.includes(':')) {
        const [cState, cSession] = cookieState.split(':');
        expectedStateToken = cState;
        sessionBinding = cSession;
      }
      if (rawState !== expectedStateToken) {
        clearOAuthStateCookie(res, provider);
        throw ApiError.unauthorized('OAuth state CSRF mismatch with cookie', 'OAUTH_STATE_INVALID');
      }

      clearOAuthStateCookie(res, provider);

      const stateResult = await OAuthService.consumeStateRecord(rawState, provider, sessionBinding);
      if (!stateResult.isValid) {
        throw ApiError.unauthorized(
          `OAuth state validation failed: ${stateResult.errorReason || 'invalid state'}`,
          'OAUTH_STATE_INVALID'
        );
      }
      stateConsumed = true;

      const profile = await OAuthService.verifyProviderCode(provider, code, {
        codeVerifier: stateResult.codeVerifier,
        nonce: stateResult.nonce,
      });
      const ipAddress = extractClientIp(req);
      const userAgent = req.headers['user-agent'];
      const previousRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      const session = await OAuthService.processOAuthCallback(
        profile,
        ipAddress,
        userAgent,
        stateResult.rememberMe !== false,
        previousRefreshToken
      );

      if (session.mfaRequired && session.mfaToken) {
        res.status(200).json({
          success: true,
          data: {
            mfa_required: true,
            mfa_token: session.mfaToken,
            expires_in: session.expiresIn,
            methods: ['totp', 'recovery_code'],
            user_hint: { username: session.user.username },
          },
        });
        return;
      }

      // Set HttpOnly refresh token cookie
      setRefreshCookies(res, session.refreshToken, session.rememberMe !== false);

      res.status(200).json({
        success: true,
        data: {
          access_token: session.accessToken,
          expires_in: session.expiresIn,
          user: session.user,
        },
      });
    } catch (err) {
      if (stateConsumed) await OAuthService.invalidateState(rawState);
      next(err);
    }
  }
}
