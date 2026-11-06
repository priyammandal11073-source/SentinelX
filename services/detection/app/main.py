from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

try:
    from app.core.config import settings
    from app.core.logging import logger
    from app.api.health import router as health_router
except ImportError:
    from services.detection.app.core.config import settings
    from services.detection.app.core.logging import logger
    from services.detection.app.api.health import router as health_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting SentinelX Detection Service on %s:%d (env: %s)", settings.HOST, settings.PORT, settings.ENVIRONMENT)
    yield
    logger.info("Shutting down SentinelX Detection Service cleanly...")


app = FastAPI(
    title="SentinelX Detection Service",
    description="Rule evaluation, correlation, and anomaly detection engine for SentinelX SOC platform",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routes
app.include_router(health_router)


@app.get("/")
async def root():
    return {
        "service": "sentinelx-detection-service",
        "status": "online",
        "docs_url": "/docs",
    }
