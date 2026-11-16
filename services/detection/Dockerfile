# ==============================================================================
# SentinelX Detection & Analytics Engine — Production Dockerfile
# ==============================================================================

FROM python:3.11-slim AS runner

WORKDIR /app

# Configure Python runtime behavior
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    HOST=0.0.0.0 \
    PORT=8000 \
    ENVIRONMENT=production

# Install minimal system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create non-root runtime user
RUN groupadd -g 10001 sentinelx && \
    useradd -u 10001 -g sentinelx -s /bin/sh -m sentinelx

# Copy Python dependency requirements
COPY services/detection/requirements.txt ./

# Install Python packages
RUN pip install --no-cache-dir -r requirements.txt

# Copy detection service source code
COPY services/detection/app ./app
COPY services/detection/pyproject.toml ./

# Assign ownership to unprivileged user
RUN chown -R sentinelx:sentinelx /app

# Switch to unprivileged user
USER sentinelx

EXPOSE 8000

# Health check probe using native Python standard library
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
