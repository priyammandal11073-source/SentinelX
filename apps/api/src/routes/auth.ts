import { Router } from 'express';
import { AuthController } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';

export const authRouter = Router();

// Public authentication routes
authRouter.post('/login', AuthController.login);
authRouter.post('/refresh', AuthController.refresh);
authRouter.post('/logout', AuthController.logout);

// Public platform configuration (banner, title, timezone, security policy metadata)
authRouter.get('/config', AuthController.getPublicConfig);

// OAuth 2.0 / OIDC authentication routes
authRouter.get('/oauth/providers', AuthController.getOAuthProviders);
authRouter.get('/oauth/:provider', AuthController.initiateOAuth);
authRouter.get('/oauth/:provider/callback', AuthController.handleOAuthCallbackGet);
authRouter.post('/oauth/:provider/callback', AuthController.handleOAuthCallbackPost);

// Authenticated session route
authRouter.get('/me', authenticate, AuthController.me);

