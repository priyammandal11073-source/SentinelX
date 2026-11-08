from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.logging import logger
from app.core.database import connect_to_mongo, close_mongo_connection, get_db
from app.engine import DetectionEngine, set_engine
from app.api.health import router as health_router
from app.api.detect import router as detect_router
from app.api.rules import router as rules_router
from app.api.alerts import router as alerts_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(
        "Starting SentinelX Detection Service on %s:%d (env: %s)",
        settings.HOST,
        settings.PORT,
        settings.ENVIRONMENT
    )
    # 1. Connect to MongoDB
    await connect_to_mongo()

    # 2. Initialize DetectionEngine and sync active detection rules
    engine = DetectionEngine(
        db=get_db(),
        backend_api_url=settings.BACKEND_API_URL,
        internal_service_key=settings.INTERNAL_SERVICE_KEY
    )
    await engine.sync_rules_from_db()
    set_engine(engine)

    yield

    logger.info("Shutting down SentinelX Detection Service cleanly...")
    await close_mongo_connection()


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
app.include_router(detect_router)
app.include_router(rules_router)
app.include_router(alerts_router)


@app.get("/")
async def root():
    return {
        "service": "sentinelx-detection-service",
        "status": "online",
        "docs_url": "/docs",
    }
