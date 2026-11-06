from typing import Optional
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from app.core.config import settings
from app.core.logging import logger

_mongo_client: Optional[AsyncIOMotorClient] = None
_db: Optional[AsyncIOMotorDatabase] = None


async def connect_to_mongo() -> None:
    global _mongo_client, _db
    try:
        logger.info("Connecting to MongoDB at %s...", settings.MONGO_URI.split("@")[-1] if "@" in settings.MONGO_URI else settings.MONGO_URI)
        _mongo_client = AsyncIOMotorClient(
            settings.MONGO_URI,
            serverSelectionTimeoutMS=5000,
        )
        _db = _mongo_client[settings.MONGO_DB_NAME]
        # Ping database to confirm connection
        await _db.command("ping")
        logger.info("Connected successfully to MongoDB database: %s", settings.MONGO_DB_NAME)
    except Exception as e:
        logger.warning("Initial MongoDB connection attempt failed: %s. Operating with fallback.", str(e))


async def close_mongo_connection() -> None:
    global _mongo_client, _db
    if _mongo_client:
        _mongo_client.close()
        _mongo_client = None
        _db = None
        logger.info("MongoDB connection closed cleanly.")


def get_db() -> Optional[AsyncIOMotorDatabase]:
    return _db


def get_client() -> Optional[AsyncIOMotorClient]:
    return _mongo_client

