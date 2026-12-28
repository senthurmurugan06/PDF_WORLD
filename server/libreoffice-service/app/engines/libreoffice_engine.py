"""LibreOffice adapter: Office -> PDF via the existing converter.

This wraps the verified job/storage/converter/validation services
unchanged; it only adapts them to the registry's ConversionResult
type and structured errors.
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any, Optional

from ..models.schemas import (
    ConversionQuality,
    InputFormat,
    JobStatus,
    OutputFormat,
)
from ..utils.logger import ServiceLogger
from .base import (
    CONVERSION_FAILED,
    CONVERSION_TIMEOUT,
    ENGINE_UNAVAILABLE,
    INVALID_FILE,
    OUTPUT_VALIDATION_FAILED,
    ConversionResult,
    EngineError,
)

logger = ServiceLogger("libreoffice-service.engines.libreoffice")

# Magic-byte expectations for Office inputs.  A mismatch is an invalid
# file, reported honestly instead of a doomed LibreOffice run.
_MAGIC: dict[str, tuple[bytes, ...]] = {
    "docx": (b"PK\x03\x04",), "xlsx": (b"PK\x03\x04",),
    "pptx": (b"PK\x03\x04",), "odt": (b"PK\x03\x04",),
    "ods": (b"PK\x03\x04",), "odp": (b"PK\x03\x04",),
    "doc": (b"\xd0\xcf\x11\xe0",), "xls": (b"\xd0\xcf\x11\xe0",),
    "ppt": (b"\xd0\xcf\x11\xe0",),
    "rtf": (b"{\\rtf",),
}


def count_pdf_pages(pdf_bytes: bytes) -> int:
    """Lightweight page count without a PDF parsing dependency."""
    count = len(re.findall(rb"/Type\s*/Page(?![s\w])", pdf_bytes))
    if count > 0:
        return count
    match = re.search(rb"/Type\s*/Pages.*?/Count\s+(\d+)", pdf_bytes, re.DOTALL)
    if match:
        return int(match.group(1))
    return 1 if pdf_bytes.startswith(b"%PDF") else 0


async def convert_office_to_pdf(
    services: dict[str, Any],
    content: bytes,
    filename: str,
    mime_type: Optional[str],
) -> ConversionResult:
    from ..services.LibreOfficeConverter import ConversionError

    ext = Path(filename).suffix.lower().lstrip(".")
    magic = _MAGIC.get(ext)
    if magic and not any(content.startswith(m) for m in magic):
        raise EngineError(
            INVALID_FILE,
            f"File '{filename}' does not look like a real .{ext} document "
            "(signature mismatch).",
            400,
        )
    try:
        input_fmt = InputFormat("html" if ext == "htm" else ext)
    except ValueError as exc:
        raise EngineError(INVALID_FILE, f"Unsupported input format: {ext}", 400) from exc

    job_service = services["jobs"]
    storage_service = services["storage"]
    validation_service = services["validation"]
    converter = services["converter"]

    try:
        validation_service.validate_input_file(
            filename=filename,
            file_size=len(content),
            content_type=mime_type,
            file_content=content,
        )
    except Exception as exc:
        raise EngineError(INVALID_FILE, str(exc), 400) from exc

    job = job_service.create_job(
        input_format=input_fmt,
        output_format=OutputFormat.PDF,
        quality=ConversionQuality.STANDARD,
        pdf_compliance=None,
        timeout=300,
        callback_url=None,
        input_filename=filename,
        file_size_bytes=len(content),
    )
    input_path = storage_service.save_upload(content, filename, job.job_id)
    warnings: list[str] = []
    try:
        job_service.update_job_status(job.job_id, JobStatus.RUNNING)
        output_path = await converter.convert_async(job, input_path)
        try:
            validation_service.validate_output(output_path, OutputFormat.PDF)
            quality_score = 100.0
        except Exception as exc:
            warnings.append(f"Output validation warning: {exc}")
            quality_score = 80.0
        with open(output_path, "rb") as fh:
            pdf_bytes = fh.read()
        if not pdf_bytes.startswith(b"%PDF"):
            raise EngineError(
                OUTPUT_VALIDATION_FAILED,
                "LibreOffice did not produce a valid PDF.",
                422,
            )
        output_filename = storage_service.get_output_filename(
            job.job_id, filename, OutputFormat.PDF.value
        )
        job_service.update_job_status(
            job.job_id,
            JobStatus.COMPLETED,
            output_path=output_path,
            output_filename=output_filename,
        )
        return ConversionResult(
            file_bytes=pdf_bytes,
            file_name=f"{Path(filename).stem}.pdf",
            mime_type="application/pdf",
            page_count=count_pdf_pages(pdf_bytes),
            quality_score=quality_score,
            engine="libreoffice",
            warnings=warnings,
        )
    except EngineError:
        job_service.update_job_status(job.job_id, JobStatus.FAILED, error="engine error")
        raise
    except ConversionError as exc:
        job_service.update_job_status(job.job_id, JobStatus.FAILED, error=str(exc))
        message = str(exc)
        if "binary not found" in message:
            raise EngineError(ENGINE_UNAVAILABLE, message, 503) from exc
        if "timed out" in message.lower():
            raise EngineError(CONVERSION_TIMEOUT, message, 503) from exc
        raise EngineError(CONVERSION_FAILED, message, 422) from exc
    except Exception as exc:
        job_service.update_job_status(job.job_id, JobStatus.FAILED, error=str(exc))
        logger.error(f"LibreOffice conversion failed: {exc}", job_id=job.job_id, exc_info=True)
        raise EngineError(
            CONVERSION_FAILED, f"Internal conversion error: {exc}", 503
        ) from exc
