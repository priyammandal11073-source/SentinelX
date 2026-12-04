# SentinelX Sovereign OAuth 2.0 & OIDC Setup Guide

SentinelX supports enterprise-grade OAuth 2.0 / OpenID Connect authentication with **Google**, **GitHub**, and **Apple**.

---

## 1. Google OAuth 2.0 Setup

1. Navigate to the [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Select your Google Cloud project (or create a new project, e.g., `sentinelx-soc`).
3. Configure the **OAuth Consent Screen**:
   - User Type: **Internal** (for organization-only workspaces) or **External**.
   - App Name: `SentinelX SOC Portal`.
   - Authorized Domains: `sentinelx.local` (or your production domain).
   - Scopes: `openid`, `https://www.googleapis.com/auth/userinfo.email`, `https://www.googleapis.com/auth/userinfo.profile`.
4. Create **Credentials** -> **OAuth Client ID**:
   - Application Type: **Web application**.
   - Name: `SentinelX Web API`.
   - Authorized JavaScript Origins: `http://localhost:5173` (development) or `https://soc.yourdomain.com`.
   - Authorized Redirect URIs:
     - Development: `http://localhost:3000/api/v1/auth/oauth/google/callback`
     - Production: `https://api.yourdomain.com/api/v1/auth/oauth/google/callback`
5. Copy your **Client ID** and **Client Secret** into `.env`:
   ```bash
   GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
   GOOGLE_CLIENT_SECRET="your-google-client-secret"
   GOOGLE_CALLBACK_URL="http://localhost:3000/api/v1/auth/oauth/google/callback"
   ```

---

## 2. GitHub OAuth App Setup

1. Open [GitHub Developer Settings](https://github.com/settings/developers).
2. Click **New OAuth App**:
   - Application name: `SentinelX SOC`.
   - Homepage URL: `http://localhost:5173` (or production URL).
   - Application description: `SentinelX Cyber Operations Platform Authentication`.
   - Authorization callback URL:
     - Development: `http://localhost:3000/api/v1/auth/oauth/github/callback`
     - Production: `https://api.yourdomain.com/api/v1/auth/oauth/github/callback`
3. Click **Register Application**.
4. Generate a new **Client Secret**.
5. Copy your **Client ID** and **Client Secret** into `.env`:
   ```bash
   GITHUB_CLIENT_ID="your-github-client-id"
   GITHUB_CLIENT_SECRET="your-github-client-secret"
   GITHUB_CALLBACK_URL="http://localhost:3000/api/v1/auth/oauth/github/callback"
   ```

---

## 3. Apple Sign In (Sign in with Apple) Setup

1. Open the [Apple Developer Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list) portal.
2. **App ID / Services ID**:
   - Register a **Services ID** (e.g. `com.sentinelx.soc.signin`).
   - Enable **Sign in with Apple**.
   - Configure Web Authentication:
     - Primary App ID: select your SentinelX App ID.
     - Domains: `sentinelx.local` (or production domain).
     - Return URLs:
       - Development: `http://localhost:3000/api/v1/auth/oauth/apple/callback`
       - Production: `https://api.yourdomain.com/api/v1/auth/oauth/apple/callback`
3. **Private Key**:
   - In Keys, create a new Key named `SentinelX Apple Sign In Key`.
   - Check **Sign in with Apple**, select the App ID, and download the `.p8` private key file.
   - Note the **Key ID** and your **Team ID** (found in Membership).
4. Copy your values into `.env`:
   ```bash
   APPLE_CLIENT_ID="com.sentinelx.soc.signin"
   APPLE_TEAM_ID="YOUR_APPLE_TEAM_ID"
   APPLE_KEY_ID="YOUR_APPLE_KEY_ID"
   APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
   APPLE_CALLBACK_URL="http://localhost:3000/api/v1/auth/oauth/apple/callback"
   ```

---

## 4. Security & Hardening Features

- **State & Nonce Validation:** Each OAuth flow uses a cryptographically signed HMAC state token with a 10-minute expiry and random cryptographic nonce to eliminate CSRF, state injection, and replay attacks.
- **Strict Verified Email Linking:** SentinelX never automatically links an account based on an unverified email. Accounts are linked only when the identity provider certifies `email_verified: true`.
- **RBAC & Zero Trust:** Newly onboarded OAuth analysts receive the default `SECURITY_ANALYST` role with granular least-privilege permissions. Role elevation requires administrative approval.
- **Audit Logging:** Every authorization attempt, signup, login, linking event, and failure writes an immutable record to `AuditLog`.
- **Confidentiality:** Client secrets and provider tokens are handled strictly on the backend and are never sent to the browser.
