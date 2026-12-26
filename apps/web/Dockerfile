# ==============================================================================
# SentinelX Web SOC Application — Multi-Stage Production Dockerfile
# ==============================================================================

# --- Stage 1: Build & Assets Compilation ---
FROM node:24-bookworm-slim AS builder

WORKDIR /app

# Copy workspace package manifests
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/

# Install workspace dependencies (skipping backend native addon compilation)
RUN npm ci --ignore-scripts

# Copy web source and assets
COPY apps/web ./apps/web

# Build production bundle with Vite
ARG VITE_API_URL=""
ARG VITE_DETECTION_SERVICE_URL=""
ENV VITE_API_URL=${VITE_API_URL} \
  VITE_DETECTION_SERVICE_URL=${VITE_DETECTION_SERVICE_URL}

RUN npm run build:web

# --- Stage 2: Production Unprivileged Nginx Server ---
FROM nginxinc/nginx-unprivileged:1.27-alpine-slim AS runner

USER root

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy compiled static assets from builder
COPY --from=builder --chown=101:101 /app/apps/web/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY --chown=101:101 apps/web/nginx.conf /etc/nginx/conf.d/default.conf

USER 101

EXPOSE 8080

# Health check probe against local unprivileged Nginx instance
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
