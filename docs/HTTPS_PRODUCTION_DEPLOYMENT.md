# SentinelX HTTPS Production Deployment Guide

## 1. Architecture Overview
`Internet / VPN (HTTPS 443)` → `sentinelx-tls-gateway` (`caddy:2.9.1-alpine`) → `sentinelx-web:8080` (`nginx-unprivileged`) → `sentinelx-api:3000` (`Express`) → `sentinelx-mongo:27017`

- Only `sentinelx-tls-gateway` publishes external ports (`443`, and optionally `80`).
- `docker-compose.prod.yml` clears host port bindings (`ports: !reset []`) for MongoDB, Detection, API, and Web.
- `apps/web/nginx.conf` preserves `X-Forwarded-Proto` from Caddy (`https`) and tightens CSP `connect-src` to `'self' wss:` over HTTPS while preserving `'self' ws: wss:` for local HTTP development.
- `TRUST_PROXY=2` on `sentinelx-api` trusts exactly the 2 internal proxy hops (`Caddy → Nginx → Express`), preventing external `X-Forwarded-For` spoofing.

## 2. Domain & DNS Requirements
Before public TLS certificate issuance, register a domain (e.g. `sentinelx.example.com`) and configure:
- **`A` record:** `sentinelx.example.com` → `<public_ipv4_address>`
- **`AAAA` record (optional):** `sentinelx.example.com` → `<public_ipv6_address>`

## 3. Windows Host Port 80 Conflict (`PID 4`) & ACME Validation Options
On this Windows host, `::80` is bound by Windows System (`PID 4` / `HTTP.sys`), while port `443` is free.
- **Option 1 (Recommended on Windows):** Use **ACME DNS-01** validation (with a Caddy DNS provider plugin and scoped DNS API token supplied via runtime secret/env — never committed) and remove `"80:80"` from `docker-compose.prod.yml`.
- **Option 2 (Linux VPS / Dedicated Host):** Free port 80 so Caddy performs automatic **ACME HTTP-01** validation and HTTP→HTTPS `308` redirects automatically.

## 4. Certificate Storage, Renewal & Backup
- **Storage:** Persisted in Docker named volume `sentinelx_caddy_data` (`/data`) and `sentinelx_caddy_config` (`/config`).
- **Automatic Renewal:** Handled automatically by Caddy before certificate expiry.
- **Backup (Read-Only):**
  ```powershell
  docker run --rm -v sentinelx_caddy_data:/data:ro -v "$env:USERPROFILE\sentinelx_recovery_backups:/backup" alpine:3.20 tar -cpzf /backup/caddy_certs_backup.tar.gz -C /data .
  ```
- **Restore:** Stop `sentinelx-tls-gateway`, extract archive into `sentinelx_caddy_data`, and restart `sentinelx-tls-gateway`.

## 5. Future Deployment Sequence (Requires Explicit Approval)
1. Copy `docker/caddy/Caddyfile.template` to `docker/caddy/Caddyfile` and set your real domain.
2. Update production `.env` origins (`CORS_ORIGIN`, `OAUTH_FRONTEND_REDIRECT_URL`, `WEBAUTHN_ORIGIN`, `WEBAUTHN_RP_ID`) to `https://<your-domain>`.
3. Rebuild `sentinelx-web` so the updated `apps/web/nginx.conf` is baked into the image.
4. Validate: `docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet`.
5. Deploy: `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d`.
