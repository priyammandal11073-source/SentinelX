import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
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

    # 3. Periodic background rule synchronization so rule updates self-heal and stay fresh
    async def _periodic_rule_sync() -> None:
        interval = max(1, int(settings.WATERMARK_POLL_INTERVAL_SEC))
        while True:
            await asyncio.sleep(interval)
            try:
                await engine.sync_rules_from_db()
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                logger.warning("Periodic rule sync failed: %s", str(exc))

    sync_task = asyncio.create_task(_periodic_rule_sync())

    try:
        yield
    finally:
        logger.info("Shutting down SentinelX Detection Service cleanly...")
        sync_task.cancel()
        with suppress(asyncio.CancelledError):
            await sync_task
        await engine.close()
        await close_mongo_connection()


is_production = settings.ENVIRONMENT.lower() == "production"
allow_credentials = "*" not in settings.cors_origins

app = FastAPI(
    title="SentinelX Detection Service",
    description="Rule evaluation, correlation, and anomaly detection engine for SentinelX SOC platform",
    version=__version__,
    lifespan=lifespan,
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
    openapi_url=None if is_production else "/openapi.json",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=allow_credentials,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Internal-Service-Key", "X-Request-Id"],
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
        "version": __version__,
        "status": "online",
        "docs_url": None if is_production else "/docs",
    }
