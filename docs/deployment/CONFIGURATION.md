# SentinelX — Configuration & Security Specification

This document details the configuration parameters, environment variables, secret generation procedures, and network security policies required to operate SentinelX securely.

---

## 1. Environment Variable Reference Matrix

All configuration is provided via environment variables (loaded from `.env` in local deployments or injected into container runtimes).

### 1.1 Core API & Ingestion Service (`apps/api`)

| Variable | Type | Default | Production Requirement | Description |
|---|---|---|:---:|---|
| `PORT` | Integer | `3000` | Optional | HTTP port for the Express application server. |
| `NODE_ENV` | Enum | `development` | **MANDATORY (`production`)** | Execution environment: `development`, `production`, `test`. |
| `TRUST_PROXY` | String / Int | `false` (`1` in Docker) | **MANDATORY** | Express `trust proxy` setting (`false`, hop count such as `1`, or trusted subnet list). |
| `ALLOW_INSECURE_DEV_SECRETS` | Boolean | `false` | **FORBIDDEN (`false`)** | Rejected on startup when `NODE_ENV=production`; never set to `true` in production. |
| `CORS_ORIGIN` | String (CSV) | `http://localhost:5173` | **MANDATORY** | Comma-delimited list of allowed browser origins for Cross-Origin Resource Sharing. |
| `MONGO_URI` | String (URI) | `mongodb://127.0.0.1:27017/sentinelx` | **MANDATORY (Authenticated)** | Authenticated MongoDB connection string including credentials and `authSource`. Unauthenticated localhost URIs are rejected in production. |
| `MONGO_APP_USERNAME` / `MONGO_APP_PASSWORD` / `MONGO_APP_PASSWORD_ENCODED` | String | `sentinelx_app` | **MANDATORY (Docker)** | Least-privilege application MongoDB user provisioned by `docker/mongo-init/01-init.js`. Set `MONGO_APP_PASSWORD_ENCODED` (URL-encoded) if the password contains reserved URI characters (`@`, `:`, `/`, `?`, `#`, `%`, `+`). |
| `INTERNAL_SERVICE_KEY` | String | `dev_internal_secret_key...` | **MANDATORY (Min 32 chars)** | Shared secret for machine-to-machine internal API calls between API & Detection. |
| `DETECTION_SERVICE_URL`| String (URL) | `http://127.0.0.1:8000` | **MANDATORY** | Base URL of the Python detection engine for batch correlation and rule syncing. |
| `JWT_ACCESS_SECRET` | String | *Dev default* | **MANDATORY (Min 32 chars)** | Secret key used to sign short-lived RS256/HS256 access tokens. |
| `JWT_ACCESS_EXPIRES_IN`| String | `15m` | Recommended `15m` | Access token lifespan before rotation. |
| `JWT_REFRESH_SECRET` | String | *Dev default* | **MANDATORY (Min 32 chars)** | Secret key used to sign long-lived refresh tokens. |
| `JWT_REFRESH_EXPIRES_IN`| String | `7d` | Recommended `7d` | Refresh token session expiration. |
| `COOKIE_SECRET` | String | *Dev default* | **MANDATORY (Min 16 chars)** | Secret key used by `cookie-parser` for signing httpOnly cookies. |
| `SETTINGS_ENCRYPTION_KEY` | String | *Dev default* | **MANDATORY (Min 32 chars)** | 256-bit symmetric key for AES-256-GCM encryption of sensitive settings at rest. |
| `ARGON2_MEMORY_COST` | Integer | `65536` | `65536` (64 MB) | Memory allocation in KB per password hash verification. |
| `ARGON2_TIME_COST` | Integer | `3` | `3` iterations | Computational rounds for Argon2id hashing. |
| `ARGON2_PARALLELISM` | Integer | `4` | `4` threads | Concurrent execution threads for Argon2id hashing. |
| `ADMIN_INITIAL_EMAIL` | String (Email)| `admin@sentinelx.local`| Optional | Initial administrative account email for database seeding. |
| `ADMIN_INITIAL_USERNAME`| String | `admin` | Optional | Initial administrative account username. |
| `ADMIN_INITIAL_PASSWORD`| String | `<SET_STRONG_ADMIN_PASSWORD>` | **MANDATORY (Secret)** | Initial password for administrative account (Min 8 chars, mixed case + symbols). |

---

### 1.2 Detection & Analytics Engine (`services/detection`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `HOST` | String | `127.0.0.1` (`0.0.0.0` in Docker) | Network bind address for Uvicorn server. |
| `PORT` | Integer | `8000` | Listening port for FastAPI service. |
| `ENVIRONMENT` | Enum | `development` | Service execution mode (`development` / `production`). |
| `LOG_LEVEL` | Enum | `INFO` | Logging threshold (`DEBUG`, `INFO`, `WARNING`, `ERROR`). |
| `INTERNAL_SERVICE_KEY` | String | *Dev default* | Shared secret matching `apps/api` for internal authentication. |
| `MONGO_URI` | String (URI) | `mongodb://127.0.0.1:27017/sentinelx` | MongoDB connection URI for direct rule queries and alert persistence. |
| `MONGO_DB_NAME` | String | `sentinelx` | Target MongoDB database name. |
| `BACKEND_API_URL` | String (URL) | `http://127.0.0.1:3000` | Core API address for rule synchronization and alert webhook dispatch. |
| `DEFAULT_SUPPRESSION_WINDOW_SEC` | Integer | `300` | Alert deduplication window in seconds (5 minutes). |

---

### 1.3 Web Frontend (`apps/web`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `VITE_API_URL` | String (URL) | Empty (uses `/api`) | Explicit API host. Leave empty in Docker when using Nginx reverse proxy. |
| `VITE_DETECTION_SERVICE_URL` | String (URL) | `http://localhost:8000` | Base URL for detection service endpoints if queried directly. |
| `VITE_APP_NAME` | String | `SentinelX Security Operations` | Application title rendered on browser tabs and headings. |

---

## 2. Cryptographic Secret Generation & Management

In `production` mode (`NODE_ENV=production`), SentinelX enforces strict startup validation: **the application will refuse to start if default development secrets are detected.**

### Generating Production Secrets
Operators should generate cryptographically random strings using OpenSSL:

```bash
# Generate 256-bit hexadecimal string (64 characters)
openssl rand -hex 32

# Or generate Base64-encoded 256-bit string
openssl rand -base64 32
```

### Required Production Secrets Checklist
Run the following in bash / PowerShell to generate unique keys for your `.env`:

```bash
echo "JWT_ACCESS_SECRET=$(openssl rand -hex 32)"
echo "JWT_REFRESH_SECRET=$(openssl rand -hex 32)"
echo "COOKIE_SECRET=$(openssl rand -hex 16)"
echo "SETTINGS_ENCRYPTION_KEY=$(openssl rand -hex 32)"
echo "INTERNAL_SERVICE_KEY=$(openssl rand -hex 32)"
# Hex output avoids URI-reserved characters (+, /, =) in MONGO_URI
echo "MONGO_INITDB_ROOT_PASSWORD=$(openssl rand -hex 24)"
echo "MONGO_APP_PASSWORD=$(openssl rand -hex 24)"
```

> **Note on Special Characters in MongoDB Passwords:** If your `MONGO_APP_PASSWORD` contains URI-reserved characters (`@`, `:`, `/`, `?`, `#`, `%`, `+`, `=`), URL-encode it into `MONGO_APP_PASSWORD_ENCODED` (or use `openssl rand -hex 24`).

### At-Rest Encryption (AES-256-GCM)
Sensitive values in the `system_settings` collection (such as external webhook keys, SMTP credentials, or OAuth client secrets) are encrypted before writing to MongoDB using **AES-256-GCM**.
- The key is derived directly from `SETTINGS_ENCRYPTION_KEY`.
- Each ciphertext contains an initialized 12-byte initialization vector (IV) and a 16-byte authentication tag to prevent tampering.
- **Backup Precaution:** If `SETTINGS_ENCRYPTION_KEY` is lost, encrypted settings cannot be decrypted. Store this key in a secure secrets manager.

---

## 3. Network Exposure & Security Policies

### Docker Network Isolation
In the containerized setup:
- Only **Nginx (`sentinelx-web`, port 80)** and optionally **Node.js (`sentinelx-api`, port 3000 bound to 127.0.0.1)** expose ports outside the Docker host.
- The `sentinelx-mongo` database port (27017) is bound strictly to `127.0.0.1` on the host, preventing external network exposure.
- All inter-container communication occurs across the private `sentinelx_network` bridge.

### Production Nginx Reverse Proxy Architecture
The production Nginx container handles:
1. **SPA Routing:** Redirects client-side URLs (`/alerts`, `/incidents`, `/log-sources`) to `index.html`.
2. **API Proxying:** Forwards `/api/*` requests internally to `http://sentinelx-api:3000`, eliminating CORS preflight overhead.
3. **WebSocket Upgrades:** Passes `/socket.io/*` traffic with `Upgrade` and `Connection` headers for real-time live events.
4. **Security Headers:** Enforces `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: strict-origin-when-cross-origin`.

---

## 4. OAuth Authentication Setup (Optional)

SentinelX supports Single Sign-On (SSO) alongside local database credentials via Google, GitHub, and Apple.

### Google OAuth 2.0
1. Open the [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Web Application).
3. Set **Authorized redirect URIs** to:
   `http://<YOUR_DOMAIN>:3000/api/v1/auth/oauth/google/callback`
4. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.

### GitHub OAuth App
1. Open [GitHub Developer Settings](https://github.com/settings/developers).
2. Register a new **OAuth Application**.
3. Set **Authorization callback URL** to:
   `http://<YOUR_DOMAIN>:3000/api/v1/auth/oauth/github/callback`
4. Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `.env`.
