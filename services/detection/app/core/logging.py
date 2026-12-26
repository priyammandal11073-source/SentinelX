import logging
import sys
import time
try:
    from app.core.config import settings
except ImportError:
    from services.detection.app.core.config import settings


def setup_logging() -> logging.Logger:
    log_format = "%(asctime)s [%(levelname)s] [%(name)s]: %(message)s"
    date_format = "%Y-%m-%dT%H:%M:%SZ"

    logging.Formatter.converter = time.gmtime
    logging.basicConfig(
        level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
        format=log_format,
        datefmt=date_format,
        stream=sys.stdout,
    )

    logger = logging.getLogger("sentinelx-detection")
    return logger


logger = setup_logging()
