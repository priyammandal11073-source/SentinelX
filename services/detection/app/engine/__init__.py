from typing import Optional
from app.engine.evaluator import SafeEvaluator, get_nested_field
from app.engine.correlation import SlidingWindowManager, parse_event_timestamp
from app.engine.suppression import SuppressionManager, generate_fingerprint, extract_entity_key
from app.engine.rules_catalog import get_baseline_rules, seed_baseline_rules, BASELINE_RULES
from app.engine.detector import DetectionEngine
from app.core.database import get_db

_global_engine: Optional[DetectionEngine] = None


def get_engine() -> DetectionEngine:
    """Returns or initializes the global DetectionEngine instance."""
    global _global_engine
    if _global_engine is None:
        _global_engine = DetectionEngine(db=get_db())
    return _global_engine


def set_engine(engine: DetectionEngine) -> None:
    """Sets the global DetectionEngine instance (useful for testing or initialization)."""
    global _global_engine
    _global_engine = engine


__all__ = [
    "SafeEvaluator",
    "get_nested_field",
    "SlidingWindowManager",
    "parse_event_timestamp",
    "SuppressionManager",
    "generate_fingerprint",
    "extract_entity_key",
    "get_baseline_rules",
    "seed_baseline_rules",
    "BASELINE_RULES",
    "DetectionEngine",
    "get_engine",
    "set_engine"
]

