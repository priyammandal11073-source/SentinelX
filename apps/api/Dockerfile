# ==============================================================================
# SentinelX Backend API & Ingestion Gateway — Multi-Stage Dockerfile
# ==============================================================================

# --- Stage 1: Build & Compilation ---
FROM node:24-bookworm-slim AS builder

WORKDIR /app

# Install build dependencies for native modules (argon2)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy workspace package manifests
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

# Install all workspace dependencies for compilation
RUN npm ci

# Copy API source and TypeScript config
COPY apps/api/tsconfig.json ./apps/api/
COPY apps/api/src ./apps/api/src

# Compile TypeScript to JavaScript (dist)
RUN npm run build --workspace=@sentinelx/api

# Reinstall production-only dependencies for @sentinelx/api cleanly (pruning web/dev deps)
RUN rm -rf apps/web node_modules && npm ci --omit=dev --workspace=@sentinelx/api

# --- Stage 2: Production Runtime ---
FROM node:24-bookworm-slim AS runner

WORKDIR /app/apps/api

# Set production environment variables
ENV NODE_ENV=production \
    PORT=3000

# Create non-privileged service user
RUN groupadd -g 10001 sentinelx && \
    useradd -u 10001 -g sentinelx -s /bin/sh -m sentinelx

# Copy package manifests and production node_modules from builder
COPY --from=builder --chown=sentinelx:sentinelx /app/package.json /app/package.json
COPY --from=builder --chown=sentinelx:sentinelx /app/node_modules /app/node_modules
COPY --from=builder --chown=sentinelx:sentinelx /app/apps/api/package.json ./package.json
COPY --from=builder --chown=sentinelx:sentinelx /app/apps/api/dist ./dist

# Pre-create writable report/evidence storage directories owned by the unprivileged runtime user
RUN mkdir -p /app/apps/api/storage/reports /app/apps/api/storage/evidence && \
    chown -R sentinelx:sentinelx /app/apps/api/storage

# Switch to unprivileged runtime user
USER sentinelx

EXPOSE 3000

# Health check probe using Node.js HTTP client
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/v1/health/ready', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

CMD ["node", "dist/index.js"]
