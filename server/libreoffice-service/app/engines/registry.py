"""Centralized engine registry and routing (Phase 52, Tasks 21-28).

One place maps (source format, target format) -> engine adapter.
The API layer never chooses engines itself and there is no silent
fallback: an unroutable pair is UNSUPPORTED_CONVERSION, an
unavailable/gated engine is a structured error.
"""

from __future__ import annotations

import asyncio
import os
import shutil
from typing import Callable, Optional

from ..config.settings import settings
from .base import (
    CONVERSION_FAILED,
    CONVERSION_TIMEOUT,
    UNSUPPORTED_CONVERSION,
    ConversionResult,
    EngineError,
    EngineHealth,
    SyncEngine,
)
from .licence import licence_warnings
from .pdf_engines import (
    Pdf2DocxEngine,
    PdfPlumberExcelEngine,
    PptxEditableEngine,
    PptxVisualEngine,
    ocr_health,
)

OFFICE_EXTENSIONS = {
    "docx", "doc", "xlsx", "xls", "pptx", "ppt",
    "rtf", "odt", "ods", "odp", "txt", "html", "htm", "csv",
}
TARGET_FORMATS = {"pdf", "docx", "pptx-visual", "pptx-editable", "xlsx"}

_PDF_ENGINES: dict[str, SyncEngine] = {
    engine.info.name: engine
    for engine in (
        Pdf2DocxEngine(),
        PptxVisualEngine(),
        PptxEditableEngine(),
        PdfPlumberExcelEngine(),
    )
}

# (source category, target format) -> engine name
_ROUTES: dict[tuple[str, str], str] = {
    ("office", "pdf"): "libreoffice",
    ("pdf", "docx"): "pdf2docx",
    ("pdf", "pptx-visual"): "pptx-visual",
    ("pdf", "pptx-editable"): "pptx-editable",
    ("pdf", "xlsx"): "pdfplumber-excel",
}

LIBREOFFICE_LICENCE = "MPL-2.0 (LibreOffice)"


def resolve_engine(source_extension: str, target_format: str) -> str:
    """Route a conversion to its engine name or raise structured error."""
    ext = source_extension.lower().lstrip(".")
    target = (target_format or "pdf").strip().lower()
    if target not in TARGET_FORMATS:
        raise EngineError(
            UNSUPPORTED_CONVERSION,
            f"Unsupported targetFormat '{target_format}'. Supported: "
            + ", ".join(sorted(TARGET_FORMATS)),
            422,
        )
    category = "pdf" if ext == "pdf" else "office" if ext in OFFICE_EXTENSIONS else None
    if category is None:
        raise EngineError(
            UNSUPPORTED_CONVERSION,
            f"Unsupported source file type '.{ext}'.",
            422,
        )
    engine = _ROUTES.get((category, target))
    if engine is None:
        raise EngineError(
            UNSUPPORTED_CONVERSION,
            f"Conversion from .{ext} to {target} is not supported. "
            "Office documents convert to PDF; PDFs convert to docx, "
            "pptx-visual, pptx-editable or xlsx.",
            422,
        )
    return engine


def engine_timeout_seconds(engine_name: str) -> float:
    env_key = engine_name.upper().replace("-", "_") + "_TIMEOUT_SECONDS"
    for key in (env_key, "ENGINE_TIMEOUT_SECONDS"):
        raw = os.getenv(key)
        if raw:
            try:
                return max(1.0, float(raw))
            except ValueError:
                pass
    engine = _PDF_ENGINES.get(engine_name)
    return engine.info.default_timeout_seconds if engine else 300.0


async def convert_pdf(
    engine_name: str, content: bytes, file_name: str
) -> ConversionResult:
    """Run a PDF engine in an executor with timeout + one transient retry."""
    engine = _PDF_ENGINES[engine_name]
    timeout = engine_timeout_seconds(engine_name)
    attempt = 0
    while True:
        attempt += 1
        try:
            return await asyncio.wait_for(
                asyncio.to_thread(engine.convert, content, file_name),
                timeout=timeout,
            )
        except asyncio.TimeoutError as exc:
            # The worker thread cannot be killed; it finishes in the
            # background and its result is discarded.
            raise EngineError(
                CONVERSION_TIMEOUT,
                f"Engine '{engine_name}' timed out after {timeout:.0f}s. "
                "No fallback was used.",
                503,
            ) from exc
        except EngineError as exc:
            if exc.transient and attempt < 2:
                continue  # exactly one controlled retry, transient only
            raise
        except Exception as exc:
            raise EngineError(
                CONVERSION_FAILED,
                f"Engine '{engine_name}' failed unexpectedly: {exc}",
                503,
            ) from exc


def engines_health(
    libreoffice_version: Optional[Callable[[], str]] = None,
) -> tuple[dict[str, dict[str, object]], list[str]]:
    """Per-engine health + warnings for GET /api/health."""
    binary = settings.libreoffice.binary_path
    binary_path = shutil.which(binary) or (binary if os.path.exists(binary) else None)
    version = libreoffice_version() if libreoffice_version else "unknown"
    lo_available = bool(binary_path) and version != "unknown"
    engines: dict[str, dict[str, object]] = {
        "libreoffice": EngineHealth(
            lo_available,
            LIBREOFFICE_LICENCE,
            False,
            f"{version} at {binary_path}" if lo_available
            else f"LibreOffice binary '{binary}' not available (version: {version})",
        ).as_dict()
    }
    for name, engine in _PDF_ENGINES.items():
        engines[name] = engine.health().as_dict()
    engines["ocr"] = ocr_health().as_dict()

    warnings = licence_warnings()
    if not engines["ocr"]["available"]:
        warnings.append(
            "OCR unavailable (tesseract not installed): scanned PDFs "
            "will return SCANNED_PDF_OCR_UNAVAILABLE for text-based targets."
        )
    for name, health in engines.items():
        if name in ("ocr", "pdf2docx"):
            continue  # already covered by licence/OCR warnings
        if not health["available"]:
            warnings.append(f"Engine '{name}' unavailable: {health['detail']}")
    return engines, warnings


def service_status(engines: dict[str, dict[str, object]]) -> str:
    """healthy when core + licence-clean engines are up.

    A licence-gated engine being off (or OCR absent) does not mark
    the whole service degraded: Office->PDF and the licence-clean
    PDF engines still work, and the warnings say what is missing.
    """
    core = ("libreoffice", "pptx-visual", "pptx-editable", "pdfplumber-excel")
    return "healthy" if all(engines[name]["available"] for name in core) else "degraded"
