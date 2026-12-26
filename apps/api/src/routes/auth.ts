import express, { Router } from 'express';
import { AuthController } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

export const authRouter = Router();

// Public authentication routes (rate-limited against brute-force / credential stuffing)
authRouter.post(
  '/register',
  authRateLimiter({ scope: 'register', maxRequests: 20, maxFailures: 10, blockDurationMs: 10 * 60_000 }),
  AuthController.register
);
authRouter.post(
  '/login',
  authRateLimiter({ scope: 'login', maxRequests: 40, maxFailures: 12, blockDurationMs: 5 * 60_000 }),
  AuthController.login
);
authRouter.post(
  '/mfa/verify',
  authRateLimiter({ scope: 'mfa-verify', maxRequests: 25, maxFailures: 8, blockDurationMs: 5 * 60_000 }),
  AuthController.verifyMfaLogin
);
authRouter.post(
  '/passkeys/authenticate/options',
  authRateLimiter({ scope: 'passkey-opts', maxRequests: 30, maxFailures: 15 }),
  AuthController.passkeyAuthOptions
);
authRouter.post(
  '/passkeys/authenticate/verify',
  authRateLimiter({ scope: 'passkey-verify', maxRequests: 25, maxFailures: 10, blockDurationMs: 5 * 60_000 }),
  AuthController.passkeyAuthVerify
);
authRouter.post(
  '/recovery-request',
  authRateLimiter({ scope: 'recovery', maxRequests: 10, maxFailures: 10, blockDurationMs: 10 * 60_000 }),
  AuthController.recoveryRequest
);

authRouter.post('/refresh', AuthController.refresh);
authRouter.post('/logout', AuthController.logout);

// Public platform configuration (banner, title, timezone, security policy metadata)
authRouter.get('/config', AuthController.getPublicConfig);

// OAuth 2.0 / OIDC authentication routes
authRouter.get('/oauth/providers', AuthController.getOAuthProviders);
authRouter.get('/oauth/:provider', AuthController.initiateOAuth);
authRouter.get('/oauth/:provider/callback', AuthController.handleOAuthCallbackGet);
authRouter.post(
  '/oauth/:provider/callback',
  express.urlencoded({ extended: false, limit: '64kb' }),
  AuthController.handleOAuthCallbackPost
);

// Authenticated operator session & account security routes
authRouter.get('/me', authenticate, AuthController.me);
authRouter.post(
  '/password/change',
  authenticate,
  authRateLimiter({ scope: 'password-change', maxRequests: 15, maxFailures: 6, blockDurationMs: 10 * 60_000 }),
  AuthController.changePassword
);

// TOTP MFA & recovery code management
authRouter.get('/mfa/status', authenticate, AuthController.getMfaStatus);
authRouter.post('/mfa/setup', authenticate, AuthController.setupMfa);
authRouter.post('/mfa/enable', authenticate, AuthController.enableMfa);
authRouter.post(
  '/mfa/disable',
  authenticate,
  authRateLimiter({ scope: 'mfa-disable', maxRequests: 15, maxFailures: 6, blockDurationMs: 10 * 60_000 }),
  AuthController.disableMfa
);
authRouter.post(
  '/mfa/recovery-codes/regenerate',
  authenticate,
  authRateLimiter({ scope: 'mfa-recovery-regen', maxRequests: 15, maxFailures: 6, blockDurationMs: 10 * 60_000 }),
  AuthController.regenerateRecoveryCodes
);

// WebAuthn / Passkey credential management
authRouter.get('/passkeys', authenticate, AuthController.listPasskeys);
authRouter.post('/passkeys/register/options', authenticate, AuthController.passkeyRegisterOptions);
authRouter.post('/passkeys/register/verify', authenticate, AuthController.passkeyRegisterVerify);
authRouter.delete('/passkeys/:id', authenticate, AuthController.revokePasskey);

// Active sessions, login history & security alerts
authRouter.get('/sessions', authenticate, AuthController.listSessions);
authRouter.delete('/sessions/:sessionId', authenticate, AuthController.revokeSession);
authRouter.post('/sessions/revoke-others', authenticate, AuthController.revokeOtherSessions);
authRouter.get('/login-activity', authenticate, AuthController.getLoginActivity);
authRouter.get('/security-alerts', authenticate, AuthController.getSecurityAlerts);
authRouter.patch('/security-alerts/:id/read', authenticate, AuthController.markSecurityAlertRead);
authRouter.post('/security-alerts/read-all', authenticate, AuthController.markAllSecurityAlertsRead);
