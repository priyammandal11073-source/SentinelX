import crypto from 'crypto';
import mongoose from 'mongoose';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/authService.js';
import { OAuthService, OAuthProviderName } from '../services/oauthService.js';
import { getPublicPlatformConfig } from '../services/settingsRuntimeService.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

const REFRESH_COOKIE_NAME = 'refreshToken';
const OAUTH_STATE_COOKIE_NAME = 'oauth_state';

function getCookieOptions() {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: (isProduction ? 'strict' : 'lax') as 'strict' | 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  };
}

function getOAuthStateCookieOptions() {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/api/v1/auth/oauth',
    maxAge: 10 * 60 * 1000, // 10 minutes
  };
}

// Zod validation schemas
const loginSchema = z.object({
  username: z.string().min(1, 'Username or email is required').max(100),
  password: z.string().min(1, 'Password is required').max(128),
});

export class AuthController {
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

      const { username, password } = validation.data;
      const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'];

      const result = await AuthService.login({
        usernameOrEmail: username,
        password,
        ipAddress,
        userAgent,
      });

      // Set HttpOnly, SameSite, Secure refresh cookie
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());

      res.status(200).json({
        success: true,
        data: {
          access_token: result.accessToken,
          expires_in: result.expiresIn,
          user: result.user,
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
      // CSRF check: verify Origin / Referer if present
      const origin = req.headers.origin || req.headers.referer;
      if (origin && env.NODE_ENV === 'production') {
        const allowed = env.CORS_ORIGIN.split(',').map((o) => o.trim());
        const originUrl = new URL(origin);
        const isAllowed = allowed.some((a) => {
          try {
            return new URL(a).origin === originUrl.origin;
          } catch {
            return false;
          }
        });
        if (!isAllowed) {
          throw ApiError.forbidden('Cross-Site Request Forgery validation failed', 'CSRF_DETECTED');
        }
      }

      const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refresh_token;

      if (!rawRefreshToken) {
        throw ApiError.unauthorized('Refresh token cookie is missing', 'REFRESH_TOKEN_INVALID');
      }

      const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'];

      const result = await AuthService.refresh(rawRefreshToken, ipAddress, userAgent);

      // Rotate refresh token cookie
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());

      res.status(200).json({
        success: true,
        data: {
          access_token: result.accessToken,
          expires_in: result.expiresIn,
        },
      });
    } catch (err) {
      // If refresh fails, clear cookie
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
      next(err);
    }
  }

  /**
   * POST /api/v1/auth/logout
   */
  static async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refresh_token;
      const currentUserId = req.user?.id;
      const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'];

      await AuthService.logout(rawRefreshToken, currentUserId, ipAddress, userAgent);

      // Clear cookie
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });

      res.status(200).json({
        success: true,
        data: {
          message: 'Logged out successfully',
        },
      });
    } catch (err) {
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

  /**
   * GET /api/v1/auth/oauth/providers
   * Returns availability status of configured OAuth providers.
   */
  static async getOAuthProviders(_req: Request, res: Response): Promise<void> {
    const statuses = OAuthService.getProviderStatuses();
    res.status(200).json({
      success: true,
      data: {
        google: { configured: statuses.google },
        github: { configured: statuses.github },
        apple: { configured: statuses.apple },
      },
    });
  }

  /**
   * GET /api/v1/auth/oauth/:provider
   * Initiates authorization redirect with opaque state token and PKCE server-side binding.
   */
  static async initiateOAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const provider = String(req.params.provider || '').toLowerCase() as OAuthProviderName;
      const sessionId = crypto.randomBytes(32).toString('hex');
      const { authorizationUrl, state } = OAuthService.generateAuthorizationFlow(provider, sessionId);

      // Set HttpOnly state cookie binding opaque state token and browser session ID
      res.cookie(OAUTH_STATE_COOKIE_NAME, `${state}:${sessionId}`, getOAuthStateCookieOptions());

      res.redirect(authorizationUrl);
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/auth/oauth/:provider/callback
   * Browser redirect callback from provider.
   */
  static async handleOAuthCallbackGet(req: Request, res: Response): Promise<void> {
    const provider = String(req.params.provider || '').toLowerCase() as OAuthProviderName;
    const frontendRedirectBase = env.OAUTH_FRONTEND_REDIRECT_URL;
    const rawState = (req.query.state as string) || '';
    let stateConsumed = false;

    try {
      const { code, error: providerError, error_description } = req.query;

      if (providerError) {
        const errorMsg = (error_description as string) || (providerError as string);
        res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/api/v1/auth/oauth' });
        res.redirect(`${frontendRedirectBase}?oauth_error=${encodeURIComponent(errorMsg)}`);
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
        res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/api/v1/auth/oauth' });
        throw ApiError.unauthorized('OAuth state validation failed: missing, invalid, expired, or CSRF mismatch', 'OAUTH_STATE_INVALID');
      }

      // Clear state cookie once used to prevent replay
      res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/api/v1/auth/oauth' });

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

      const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'];

      // Process user lookup, linking, or registration
      const session = await OAuthService.processOAuthCallback(profile, ipAddress, userAgent);

      // Set HttpOnly refresh token cookie
      res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, getCookieOptions());

      // Redirect to frontend on successful authentication
      res.redirect(`${frontendRedirectBase}?oauth=success`);
    } catch (err: any) {
      res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/api/v1/auth/oauth' });
      if (stateConsumed) await OAuthService.invalidateState(rawState);
      let errorMessage = err?.message || 'Authentication with identity provider failed';
      if (
        err?.name === 'MongooseError' ||
        err?.code === 'DATABASE_UNAVAILABLE' ||
        err?.code === 'DATABASE_DISCONNECTED' ||
        err?.statusCode === 503 ||
        mongoose.connection?.readyState !== 1
      ) {
        errorMessage = 'Security operations database is currently unavailable. Please retry shortly.';
      }
      res.redirect(`${frontendRedirectBase}?oauth_error=${encodeURIComponent(errorMessage)}`);
    }
  }

  /**
   * POST /api/v1/auth/oauth/:provider/callback
   * Direct programmatic / API callback handler (also supports Apple form_post).
   */
  static async handleOAuthCallbackPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    const rawState = (req.body?.state || req.query?.state || '') as string;
    let stateConsumed = false;
    try {
      const provider = String(req.params.provider || '').toLowerCase() as OAuthProviderName;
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

      // If state cookie is also present, ensure exact match and extract session binding
      const cookieState = req.cookies?.[OAUTH_STATE_COOKIE_NAME] || '';
      let sessionBinding: string | undefined;
      if (cookieState) {
        let expectedStateToken = cookieState;
        if (cookieState.includes(':')) {
          const [cState, cSession] = cookieState.split(':');
          expectedStateToken = cState;
          sessionBinding = cSession;
        }
        if (rawState !== expectedStateToken) {
          res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/api/v1/auth/oauth' });
          throw ApiError.unauthorized('OAuth state CSRF mismatch with cookie', 'OAUTH_STATE_INVALID');
        }
      }

      res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/api/v1/auth/oauth' });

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
      const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '127.0.0.1';
      const userAgent = req.headers['user-agent'];

      const session = await OAuthService.processOAuthCallback(profile, ipAddress, userAgent);

      // Set HttpOnly refresh token cookie
      res.cookie(REFRESH_COOKIE_NAME, session.refreshToken, getCookieOptions());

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

