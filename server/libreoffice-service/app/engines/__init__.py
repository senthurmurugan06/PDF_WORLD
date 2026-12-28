"""Multi-engine conversion package (Phase 52)."""

from .base import ConversionResult, EngineError, EngineHealth, EngineInfo
from .licence import agpl_engines_enabled, licence_warnings
from .registry import (
    TARGET_FORMATS,
    convert_pdf,
    engines_health,
    resolve_engine,
    service_status,
)

__all__ = [
    "TARGET_FORMATS",
    "ConversionResult",
    "EngineError",
    "EngineHealth",
    "EngineInfo",
    "agpl_engines_enabled",
    "convert_pdf",
    "engines_health",
    "licence_warnings",
    "resolve_engine",
    "service_status",
]
