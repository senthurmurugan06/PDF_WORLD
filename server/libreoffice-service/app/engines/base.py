"""Typed interfaces and structured errors for conversion engines.

Phase 52 (Tasks 21-45): every conversion direction is an engine adapter
behind one registry.  Adapters raise :class:`EngineError` with a stable
machine-readable ``code``; the API layer turns that into the structured
error response.  There is deliberately no silent fallback anywhere in
this package: if the routed engine cannot run, the caller gets an error.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol, runtime_checkable

# --- Stable structured error codes (API contract) ---------------------------
INVALID_FILE = "INVALID_FILE"
UNSUPPORTED_CONVERSION = "UNSUPPORTED_CONVERSION"
ENGINE_UNAVAILABLE = "ENGINE_UNAVAILABLE"
ENGINE_DISABLED_LICENCE = "ENGINE_DISABLED_LICENCE"
SCANNED_PDF_OCR_UNAVAILABLE = "SCANNED_PDF_OCR_UNAVAILABLE"
CONVERSION_TIMEOUT = "CONVERSION_TIMEOUT"
OUTPUT_VALIDATION_FAILED = "OUTPUT_VALIDATION_FAILED"
NO_TABLES_FOUND = "NO_TABLES_FOUND"
CONVERSION_FAILED = "CONVERSION_FAILED"


class EngineError(Exception):
    """Structured conversion failure.

    ``transient`` marks failures worth exactly one controlled retry
    (e.g. a worker/subprocess crash).  Invalid input, licence gating and
    unsupported conversions are never transient.
    """

    def __init__(
        self,
        code: str,
        message: str,
        http_status: int = 422,
        transient: bool = False,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status
        self.transient = transient


@dataclass(frozen=True)
class EngineInfo:
    """Static metadata for one engine adapter."""

    name: str
    licence: str
    gated: bool  # True if behind the ENABLE_AGPL_ENGINES licence gate
    description: str
    default_timeout_seconds: float = 180.0


@dataclass(frozen=True)
class EngineHealth:
    available: bool
    licence: str
    gated: bool
    detail: str

    def as_dict(self) -> dict[str, object]:
        return {
            "available": self.available,
            "licence": self.licence,
            "gated": self.gated,
            "detail": self.detail,
        }


@dataclass
class ConversionResult:
    """Validated output of one engine conversion."""

    file_bytes: bytes
    file_name: str
    mime_type: str
    page_count: int
    quality_score: float
    engine: str
    warnings: list[str] = field(default_factory=list)
    validation_status: str = "passed"
    blank_pages: list[int] = field(default_factory=list)


@runtime_checkable
class SyncEngine(Protocol):
    """Synchronous (CPU-bound) engine adapter, run in an executor."""

    info: EngineInfo

    def health(self) -> EngineHealth:
        ...

    def convert(self, content: bytes, file_name: str) -> ConversionResult:
        ...
