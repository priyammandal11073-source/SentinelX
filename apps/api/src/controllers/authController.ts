import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/authService.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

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
}

