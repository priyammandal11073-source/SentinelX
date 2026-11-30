from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import List, Optional
from playwright.async_api import Page
from ..models import (
    AuditCheckResult,
    AuditRouteConfig,
    AuditViewport,
    ThemeMode,
)
from ..collector import EvidenceCollector


@dataclass
class AuditContext:
    """Carries execution metadata, active configuration, and telemetry for a check."""
    route_config: AuditRouteConfig
    viewport: AuditViewport
    theme: ThemeMode
    collector: EvidenceCollector
    is_authenticated: bool
    base_url: str


class BaseRule(ABC):
    """Abstract base class for all UI self-audit detection rules."""

    name: str = "BaseRule"
    description: str = ""

    @abstractmethod
    async def evaluate(self, page: Page, context: AuditContext) -> List[AuditCheckResult]:
        """Evaluates the page and returns a list of AuditCheckResult records."""
        pass
