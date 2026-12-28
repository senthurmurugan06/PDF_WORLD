"""
Frontend conversion endpoints (multi-engine, Phase 52).

    GET  /api/health
        -> {"status": "healthy"|"degraded",
            "engines": {<name>: {"available": bool, "licence": str,
                                 "gated": bool, "detail": str}},
            "warnings": [str], ...existing fields}

    POST /api/convert
        <- {"file": "<base64>", "fileName": "doc.docx"|"doc.pdf",
            "mimeType": "application/...",
            "targetFormat": "pdf"|"docx"|"pptx-visual"|"pptx-editable"|"xlsx"}
           (targetFormat absent = "pdf", the original Office->PDF flow)
        -> PDF target:  {"success": true, "pdf": "<base64>",
                         "file": "<base64, same as pdf>",
                         "fileName": "doc.pdf", "mimeType": "application/pdf",
                         "pageCount": n, "qualityScore": n, "blankPages": [],
                         "validationStatus": "passed", "warnings": [],
                         "errors": [], "duration": ms,
                         "engine": "libreoffice", "fallback": false}
        -> other targets: {"success": true, "file": "<base64>",
                         "fileName": "doc.docx", "mimeType": "...",
                         "pageCount": n, "qualityScore": n,
                         "validationStatus": "passed", "warnings": [],
                         "errors": [], "duration": ms,
                         "engine": "<engine>", "fallback": false}
        -> errors: HTTP 400/422/503
                         {"success": false, "errors": [str],
                          "errorCode": "INVALID_FILE"|"UNSUPPORTED_CONVERSION"|
                            "ENGINE_UNAVAILABLE"|"ENGINE_DISABLED_LICENCE"|
                            "SCANNED_PDF_OCR_UNAVAILABLE"|"CONVERSION_TIMEOUT"|
                            "OUTPUT_VALIDATION_FAILED"|"NO_TABLES_FOUND"|
                            "CONVERSION_FAILED", ...}

Routing is centralized in app.engines.registry.  There is no silent
fallback: if the routed engine is unavailable, gated off, or fails,
the caller gets a structured error.  The versioned /api/v1 job API
is unchanged.
"""

from __future__ import annotations

import base64
import binascii
import time
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from ..config.settings import settings
from ..engines.base import INVALID_FILE, EngineError
from ..engines.libreoffice_engine import convert_office_to_pdf
from ..engines.registry import (
    convert_pdf,
    engines_health,
    resolve_engine,
    service_status,
)
from ..utils.logger import ServiceLogger
from ..utils.sanitizer import sanitize_filename

router = APIRouter()
logger = ServiceLogger("libreoffice-service.api.compat")

_start_time = time.time()


class CompatConvertRequest(BaseModel):
    """JSON payload sent by the web frontend conversion pipeline."""

    file: str = Field(..., description="Base64-encoded input file")
    fileName: str = Field(..., description="Original file name with extension")
    mimeType: Optional[str] = Field(default=None, description="Input MIME type")
    targetFormat: Optional[str] = Field(
        default=None,
        description="pdf (default) | docx | pptx-visual | pptx-editable | xlsx",
    )


def _error(error: EngineError, duration_ms: float) -> JSONResponse:
    return JSONResponse(
        status_code=error.http_status,
        content={
            "success": False,
            "file": None,
            "pdf": None,
            "fileName": None,
            "mimeType": None,
            "pageCount": 0,
            "qualityScore": 0,
            "blankPages": [],
            "validationStatus": "failed",
            "warnings": [],
            "errors": [error.message],
            "errorCode": error.code,
            "duration": round(duration_ms),
            "engine": None,
            "fallback": False,
        },
    )


@router.get("/api/health", summary="Frontend-compatible health check")
async def compat_health() -> dict[str, Any]:
    """Status is 'healthy' when core + licence-clean engines are up."""
    from ..main import get_services

    services = get_services()
    converter = services.get("converter")
    version = converter.get_version() if converter else "unknown"
    engines, warnings = engines_health(
        libreoffice_version=(converter.get_version if converter else None)
    )
    status = service_status(engines)
    return {
        "status": status,
        "engines": engines,
        "warnings": warnings,
        "officeEngine": "available" if engines["libreoffice"]["available"] else "unavailable",
        "libreOfficeVersion": version,
        "activeConversions": 0,
        "totalConversions": 0,
        "uptime": time.time() - _start_time,
    }


@router.post("/api/convert", summary="Multi-engine conversion")
async def compat_convert(payload: CompatConvertRequest, request: Request):
    from ..main import get_services

    start = time.time()

    def elapsed() -> float:
        return (time.time() - start) * 1000

    try:
        try:
            content = base64.b64decode(payload.file, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise EngineError(INVALID_FILE, "file is not valid base64", 400) from exc
        if not content:
            raise EngineError(INVALID_FILE, "file is empty", 400)
        max_bytes = settings.storage.max_file_size_mb * 1024 * 1024
        if len(content) > max_bytes:
            raise EngineError(
                INVALID_FILE,
                f"File size {len(content) / 1024 / 1024:.1f}MB exceeds "
                f"maximum {settings.storage.max_file_size_mb}MB",
                400,
            )

        filename = sanitize_filename(payload.fileName or "document.docx")
        extension = Path(filename).suffix.lower().lstrip(".")
        target = (payload.targetFormat or "pdf").strip().lower()
        engine_name = resolve_engine(extension, target)

        if engine_name == "libreoffice":
            result = await convert_office_to_pdf(
                get_services(), content, filename, payload.mimeType
            )
        else:
            result = await convert_pdf(engine_name, content, filename)

        encoded = base64.b64encode(result.file_bytes).decode("ascii")
        body: dict[str, Any] = {
            "success": True,
            "file": encoded,
            "fileName": result.file_name,
            "mimeType": result.mime_type,
            "pageCount": result.page_count,
            "qualityScore": result.quality_score,
            "validationStatus": result.validation_status,
            "warnings": result.warnings,
            "errors": [],
            "duration": round(elapsed()),
            "engine": result.engine,
            "fallback": False,
        }
        if target == "pdf":
            body["pdf"] = encoded
            body["blankPages"] = result.blank_pages
        return body

    except EngineError as error:
        logger.warning(
            f"Conversion rejected/failed [{error.code}]: {error.message}",
        )
        return _error(error, elapsed())
    except Exception as exc:  # pragma: no cover - defensive
        logger.error(f"Compat conversion failed: {exc}", exc_info=True)
        return _error(
            EngineError("CONVERSION_FAILED", f"Internal conversion error: {exc}", 503),
            elapsed(),
        )
