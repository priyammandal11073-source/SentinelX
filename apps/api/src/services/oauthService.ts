import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User.js';
import { Role, IRole } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { generateAccessToken, generateRefreshToken, hashToken } from '../utils/token.js';
import { recordAudit } from './auditService.js';
import { ApiError } from '../utils/errors.js';
import { env } from '../config/env.js';

export type OAuthProviderName = 'google' | 'apple' | 'github';

export interface OAuthVerifiedProfile {
  provider: OAuthProviderName;
  provider_user_id: string;
  email?: string;
  email_verified: boolean;
  first_name: string;
  last_name: string;
  avatar_url?: string;
}

export interface OAuthSessionResult {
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
      avatar_url?: string;
    };
  };
}

export class OAuthService {
  /**
   * Check if a provider is configured with necessary credentials in the current environment.
   */
  static isProviderConfigured(provider: OAuthProviderName): boolean {
    switch (provider) {
      case 'google':
        return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
      case 'github':
        return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);
      case 'apple':
        return Boolean(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY);
      default:
        return false;
    }
  }

  /**
   * Get configuration status for all providers.
   */
  static getProviderStatuses(): Record<OAuthProviderName, boolean> {
    return {
      google: this.isProviderConfigured('google'),
      github: this.isProviderConfigured('github'),
      apple: this.isProviderConfigured('apple'),
    };
  }

  /**
   * Generate a cryptographically signed HMAC state token for a given provider.
   */
  static generateStateToken(provider: OAuthProviderName): string {
    const nonce = crypto.randomBytes(16).toString('hex');
    const timestamp = Date.now();
    const payload = `${provider}:${nonce}:${timestamp}`;
    const hmac = crypto.createHmac('sha256', env.COOKIE_SECRET).update(payload).digest('hex');
    return `${payload}:${hmac}`;
  }

  /**
   * Generate cryptographically signed state and authorization URL for a given provider.
   */
  static generateAuthorizationFlow(provider: OAuthProviderName): {
    authorizationUrl: string;
    state: string;
  } {
    if (!['google', 'apple', 'github'].includes(provider)) {
      throw ApiError.badRequest(`Unsupported OAuth provider: ${provider}`, 'OAUTH_PROVIDER_UNSUPPORTED');
    }

    if (!this.isProviderConfigured(provider)) {
      throw ApiError.badRequest(
        `OAuth provider '${provider}' is not configured on this SentinelX server. Missing credentials in environment.`,
        'OAUTH_PROVIDER_NOT_CONFIGURED'
      );
    }

    const state = this.generateStateToken(provider);

    let authorizationUrl = '';

    switch (provider) {
      case 'google': {
        const params = new URLSearchParams({
          client_id: env.GOOGLE_CLIENT_ID!,
          redirect_uri: env.GOOGLE_CALLBACK_URL,
          response_type: 'code',
          scope: 'openid email profile',
          access_type: 'online',
          state,
          prompt: 'select_account',
        });
        authorizationUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
        break;
      }
      case 'github': {
        const params = new URLSearchParams({
          client_id: env.GITHUB_CLIENT_ID!,
          redirect_uri: env.GITHUB_CALLBACK_URL,
          scope: 'read:user user:email',
          state,
        });
        authorizationUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;
        break;
      }
      case 'apple': {
        const params = new URLSearchParams({
          client_id: env.APPLE_CLIENT_ID!,
          redirect_uri: env.APPLE_CALLBACK_URL,
          response_type: 'code id_token',
          response_mode: 'form_post',
          scope: 'name email',
          state,
        });
        authorizationUrl = `https://appleid.apple.com/auth/authorize?${params.toString()}`;
        break;
      }
    }

    return { authorizationUrl, state };
  }

  /**
   * Validate cryptographically signed state token to mitigate CSRF and replay attacks.
   */
  static validateState(state: string, expectedProvider: OAuthProviderName): boolean {
    if (!state || typeof state !== 'string') return false;

    const parts = state.split(':');
    if (parts.length !== 4) return false;

    const [provider, nonce, timestampStr, signature] = parts;
    if (provider !== expectedProvider) return false;

    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) return false;

    // Check expiration: maximum 10-minute state window
    const now = Date.now();
    if (now - timestamp > 10 * 60 * 1000 || timestamp > now + 60 * 1000) {
      return false;
    }

    const payload = `${provider}:${nonce}:${timestampStr}`;
    const expectedHmac = crypto.createHmac('sha256', env.COOKIE_SECRET).update(payload).digest('hex');

    // Constant-time signature comparison
    try {
      return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedHmac, 'hex'));
    } catch {
      return false;
    }
  }

  /**
   * Exchange authorization code and verify identity with provider.
   * Can be overridden in tests via mock handler.
   */
  static async verifyProviderCode(
    provider: OAuthProviderName,
    code: string
  ): Promise<OAuthVerifiedProfile> {
    switch (provider) {
      case 'google':
        return this.verifyGoogle(code);
      case 'github':
        return this.verifyGitHub(code);
      case 'apple':
        return this.verifyApple(code);
      default:
        throw ApiError.badRequest(`Unsupported provider: ${provider}`, 'OAUTH_PROVIDER_UNSUPPORTED');
    }
  }

  /**
   * Google OAuth2 / OpenID Connect verification.
   */
  private static async verifyGoogle(code: string): Promise<OAuthVerifiedProfile> {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID!,
        client_secret: env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      throw ApiError.unauthorized(`Google token exchange failed: ${errBody}`, 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    // Fetch user profile from Google UserInfo endpoint
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!userRes.ok) {
      throw ApiError.unauthorized('Failed to fetch Google user profile', 'OAUTH_PROFILE_FETCH_FAILED');
    }

    const userData = await userRes.json();

    return {
      provider: 'google',
      provider_user_id: userData.sub,
      email: userData.email,
      email_verified: Boolean(userData.email_verified),
      first_name: userData.given_name || userData.name?.split(' ')[0] || 'Analyst',
      last_name: userData.family_name || userData.name?.split(' ').slice(1).join(' ') || 'SecOps',
      avatar_url: userData.picture,
    };
  }

  /**
   * GitHub OAuth verification.
   */
  private static async verifyGitHub(code: string): Promise<OAuthVerifiedProfile> {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: env.GITHUB_CALLBACK_URL,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      throw ApiError.unauthorized(`GitHub token exchange failed: ${errBody}`, 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    if (tokenData.error) {
      throw ApiError.unauthorized(`GitHub authorization error: ${tokenData.error_description || tokenData.error}`, 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const accessToken = tokenData.access_token;

    // Fetch User Profile
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'SentinelX-SOC-Platform',
      },
    });

    if (!userRes.ok) {
      throw ApiError.unauthorized('Failed to fetch GitHub user profile', 'OAUTH_PROFILE_FETCH_FAILED');
    }

    const userData = await userRes.json();

    // Fetch User Emails to find verified primary email
    let verifiedEmail: string | undefined = undefined;
    let isEmailVerified = false;

    try {
      const emailRes = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'User-Agent': 'SentinelX-SOC-Platform',
        },
      });

      if (emailRes.ok) {
        const emails: Array<{ email: string; primary: boolean; verified: boolean }> = await emailRes.json();
        const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
        if (primary) {
          verifiedEmail = primary.email;
          isEmailVerified = primary.verified;
        }
      }
    } catch {
      // Fallback to public email if email list fails
    }

    if (!verifiedEmail && userData.email) {
      verifiedEmail = userData.email;
      isEmailVerified = false; // Cannot certify without verified flag
    }

    const nameParts = (userData.name || userData.login || 'SecOps Analyst').trim().split(/\s+/);
    const firstName = nameParts[0] || 'Analyst';
    const lastName = nameParts.slice(1).join(' ') || 'GitHub';

    return {
      provider: 'github',
      provider_user_id: String(userData.id),
      email: verifiedEmail,
      email_verified: isEmailVerified,
      first_name: firstName,
      last_name: lastName,
      avatar_url: userData.avatar_url,
    };
  }

  /**
   * Apple Sign In verification.
   */
  private static async verifyApple(code: string): Promise<OAuthVerifiedProfile> {
    // Generate ES256 Client Secret JWT for Apple
    const now = Math.floor(Date.now() / 1000);
    const clientSecret = jwt.sign(
      {
        iss: env.APPLE_TEAM_ID,
        iat: now,
        exp: now + 86400 * 30, // 30 days
        aud: 'https://appleid.apple.com',
        sub: env.APPLE_CLIENT_ID,
      },
      env.APPLE_PRIVATE_KEY!,
      {
        algorithm: 'ES256',
        header: {
          kid: env.APPLE_KEY_ID,
          alg: 'ES256',
        },
      }
    );

    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.APPLE_CLIENT_ID!,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: env.APPLE_CALLBACK_URL,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      throw ApiError.unauthorized(`Apple token exchange failed: ${errBody}`, 'OAUTH_TOKEN_EXCHANGE_FAILED');
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;
    const decoded = jwt.decode(idToken) as { sub: string; email?: string; email_verified?: boolean | string };

    if (!decoded || !decoded.sub) {
      throw ApiError.unauthorized('Invalid Apple identity token', 'OAUTH_TOKEN_INVALID');
    }

    return {
      provider: 'apple',
      provider_user_id: decoded.sub,
      email: decoded.email,
      email_verified: Boolean(decoded.email_verified),
      first_name: 'Apple',
      last_name: 'User',
    };
  }

  /**
   * Process verified OAuth profile: authenticate existing user, link account, or register new user.
   */
  static async processOAuthCallback(
    profile: OAuthVerifiedProfile,
    ipAddress: string,
    userAgent?: string
  ): Promise<OAuthSessionResult> {
    const { provider, provider_user_id, email, email_verified, first_name, last_name, avatar_url } = profile;

    // 1. Check if user with this exact (provider, provider_user_id) already exists
    let user = await User.findOne({
      'oauth_providers.provider': provider,
      'oauth_providers.provider_user_id': provider_user_id,
    }).populate<{ role_id: IRole }>('role_id');

    let auditAction = 'AUTH_OAUTH_LOGIN_SUCCESS';

    if (user) {
      // User found by linked provider ID!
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
          metadata: { status: user.status, provider },
        });
        throw ApiError.unauthorized('User account is disabled or suspended', 'INVALID_CREDENTIALS');
      }

      // Update avatar if not present
      if (avatar_url && !user.profile.avatar_url) {
        user.profile.avatar_url = avatar_url;
        await user.save();
      }
    } else {
      // 2. Not found by provider ID. Check if existing user has matching verified email.
      if (email && email_verified) {
        const existingEmailUser = await User.findOne({
          email: email.toLowerCase().trim(),
        }).populate<{ role_id: IRole }>('role_id');

        if (existingEmailUser) {
          // SAFE ACCOUNT LINKING: Verified provider email matches existing SentinelX user
          user = existingEmailUser;

          if (user.status !== 'ACTIVE') {
            throw ApiError.unauthorized('User account is disabled or suspended', 'INVALID_CREDENTIALS');
          }

          user.oauth_providers.push({
            provider,
            provider_user_id,
            email: email.toLowerCase().trim(),
            email_verified: true,
            avatar_url,
            linked_at: new Date(),
          });

          if (avatar_url && !user.profile.avatar_url) {
            user.profile.avatar_url = avatar_url;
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
            action: 'AUTH_OAUTH_ACCOUNT_LINKED',
            target_resource: { collection_name: 'users', resource_id: user._id.toString() },
            status: 'SUCCESS',
            metadata: {
              provider,
              provider_user_id,
              verified_email: email,
            },
          });

          auditAction = 'AUTH_OAUTH_LINK_LOGIN';
        }
      } else if (email && !email_verified) {
        // STRICT SECURITY RULE: Refuse to automatically link accounts on unverified emails!
        const existingEmailUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingEmailUser) {
          await recordAudit({
            actor: {
              username: email,
              ip_address: ipAddress,
              user_agent: userAgent,
            },
            action: 'AUTH_OAUTH_UNVERIFIED_EMAIL_REJECTED',
            target_resource: { collection_name: 'users', resource_id: existingEmailUser._id.toString() },
            status: 'FAILURE',
            metadata: {
              reason: 'Attempted to merge account with unverified provider email',
              provider,
              provider_user_id,
            },
          });
          throw ApiError.conflict(
            `An account with email '${email}' exists, but the ${provider} account email is unverified. Automatic account merging is prohibited for security.`,
            'OAUTH_UNVERIFIED_EMAIL_CONFLICT'
          );
        }
      }

      // 3. If still no user, register a new SentinelX user
      if (!user) {
        // Find default analyst role
        const defaultRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
        if (!defaultRole) {
          throw ApiError.internal('Default role SECURITY_ANALYST not configured in database');
        }

        // Generate clean, unique username
        const baseUsername = (
          (email ? email.split('@')[0] : `${provider}_${first_name}`)
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '')
            .slice(0, 20) || `analyst_${provider}`
        );

        let finalUsername = baseUsername;
        let suffix = 1;
        while (await User.exists({ username: finalUsername })) {
          finalUsername = `${baseUsername.slice(0, 16)}_${suffix++}`;
        }

        // Final safe email for account
        const accountEmail = (
          email ? email.toLowerCase().trim() : `${finalUsername}@${provider}.sentinelx.local`
        );

        const createdUserDoc = await User.create({
          username: finalUsername,
          email: accountEmail,
          role_id: defaultRole._id,
          status: 'ACTIVE',
          profile: {
            first_name: first_name || 'SecOps',
            last_name: last_name || 'Analyst',
            title: 'Security Operations Analyst',
            department: 'Threat Defense',
            avatar_url: avatar_url || undefined,
          },
          security: {
            failed_login_attempts: 0,
            password_changed_at: new Date(),
          },
          oauth_providers: [
            {
              provider,
              provider_user_id,
              email: email ? email.toLowerCase().trim() : undefined,
              email_verified,
              avatar_url,
              linked_at: new Date(),
            },
          ],
        });

        // Populate role_id
        user = await User.findById(createdUserDoc._id).populate<{ role_id: IRole }>('role_id');

        await recordAudit({
          actor: {
            user_id: user!._id,
            username: user!.username,
            role: defaultRole.name,
            ip_address: ipAddress,
            user_agent: userAgent,
          },
          action: 'AUTH_OAUTH_SIGNUP',
          target_resource: { collection_name: 'users', resource_id: user!._id.toString() },
          status: 'SUCCESS',
          metadata: {
            provider,
            provider_user_id,
            email: accountEmail,
            email_verified,
          },
        });

        auditAction = 'AUTH_OAUTH_SIGNUP_SUCCESS';
      }
    }

    if (!user) {
      throw ApiError.internal('Failed to resolve or create user from OAuth identity');
    }

    const role = user.role_id as IRole;

    // 4. Issue SentinelX Refresh Token & Family Session
    const familyId = crypto.randomUUID();
    const rawRefreshToken = generateRefreshToken();
    const hashedRefreshToken = hashToken(rawRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await RefreshToken.create({
      token_hash: hashedRefreshToken,
      user_id: user._id,
      family_id: familyId,
      is_revoked: false,
      expires_at: refreshExpiresAt,
      created_by_ip: ipAddress,
      user_agent: userAgent || 'OAuth Client',
    });

    // 5. Generate Access Token
    const accessToken = generateAccessToken({
      sub: user._id.toString(),
      username: user.username,
      email: user.email,
      role: role.name,
    });

    // 6. Record Audit Log
    await recordAudit({
      actor: {
        user_id: user._id,
        username: user.username,
        role: role.name,
        ip_address: ipAddress,
        user_agent: userAgent,
      },
      action: auditAction,
      target_resource: { collection_name: 'users', resource_id: user._id.toString() },
      status: 'SUCCESS',
      metadata: { provider, provider_user_id, family_id: familyId },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: 900,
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
          avatar_url: user.profile.avatar_url,
        },
      },
    };
  }
}
