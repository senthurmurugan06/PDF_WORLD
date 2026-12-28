"""
Conversion API endpoint.
Handles document conversion requests.
"""

from __future__ import annotations

import os
import time
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from ..models.schemas import (
    ConversionJob,
    ConversionQuality,
    ConversionRequest,
    ConversionResponse,
    ErrorResponse,
    InputFormat,
    JobStatus,
    JobStatusResponse,
    OutputFormat,
)
from ..utils.logger import ServiceLogger
from ..utils.sanitizer import sanitize_filename, validate_extension

router = APIRouter()
logger = ServiceLogger("libreoffice-service.api.convert")


@router.post(
    "/convert",
    response_model=ConversionResponse,
    responses={
        400: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
    summary="Convert a document",
    description="Upload a document for conversion to the specified output format.",
)
async def convert_document(
    file: UploadFile = File(..., description="Document file to convert"),
    input_format: Optional[str] = Form(None, description="Input format (auto-detected if not provided)"),
    output_format: str = Form("pdf", description="Output format"),
    quality: str = Form("standard", description="Conversion quality"),
    pdf_compliance: Optional[str] = Form(None, description="PDF/A compliance level"),
    timeout: Optional[int] = Form(None, description="Timeout in seconds"),
    callback_url: Optional[str] = Form(None, description="Webhook URL for async notification"),
) -> ConversionResponse:
    """
    Convert a document to the specified format.

    Supports: DOCX, DOC, XLSX, XLS, PPTX, PPT, RTF, ODT, ODS, ODP, TXT, HTML, CSV

    Output formats: PDF, PDF/A, PNG, JPEG, SVG
    """
    from ..services import JobService, StorageService, ValidationService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]
    storage_service: StorageService = services["storage"]
    validation_service: ValidationService = services["validation"]

    # Read file content
    content = await file.read()
    filename = sanitize_filename(file.filename or "document.docx")

    # Auto-detect format if not provided
    detected_format = input_format
    if not detected_format:
        from ..utils.sanitizer import detect_format
        detected_format = detect_format(filename, file.content_type)

    if not detected_format:
        raise HTTPException(
            status_code=400,
            detail="Could not determine input format. Please specify input_format.",
        )

    try:
        input_fmt = InputFormat(detected_format)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported input format: {detected_format}",
        )

    try:
        output_fmt = OutputFormat(output_format.lower())
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported output format: {output_format}",
        )

    try:
        quality_level = ConversionQuality(quality.lower())
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid quality level: {quality}",
        )

    # Validate input file
    try:
        validation_service.validate_input_file(
            filename=filename,
            file_size=len(content),
            content_type=file.content_type,
            file_content=content,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Create job
    job = job_service.create_job(
        input_format=input_fmt,
        output_format=output_fmt,
        quality=quality_level,
        pdf_compliance=pdf_compliance,
        timeout=timeout or 300,
        callback_url=callback_url,
        input_filename=filename,
        file_size_bytes=len(content),
    )

    # Save uploaded file
    input_path = storage_service.save_upload(content, filename, job.job_id)

    # Start conversion in background
    from ..services.LibreOfficeConverter import LibreOfficeConverter, ConversionError

    converter: LibreOfficeConverter = services["converter"]

    try:
        job_service.update_job_status(job.job_id, JobStatus.RUNNING)

        output_path = await converter.convert_async(job, input_path)

        # Validate output
        try:
            validation_service.validate_output(output_path, output_fmt)
        except Exception as e:
            logger.warning(f"Output validation warning: {e}", job_id=job.job_id)

        # Get output filename
        output_filename = storage_service.get_output_filename(
            job.job_id, filename, output_fmt.value
        )

        job_service.update_job_status(
            job.job_id,
            JobStatus.COMPLETED,
            output_path=output_path,
            output_filename=output_filename,
        )

        return ConversionResponse(
            job_id=job.job_id,
            status=JobStatus.COMPLETED,
            message="Conversion completed successfully",
            created_at=job.created_at,
        )

    except ConversionError as e:
        job_service.update_job_status(
            job.job_id,
            JobStatus.FAILED,
            error=str(e),
        )
        raise HTTPException(status_code=422, detail=str(e))

    except Exception as e:
        job_service.update_job_status(
            job.job_id,
            JobStatus.FAILED,
            error=f"Internal error: {str(e)}",
        )
        logger.error(f"Conversion failed: {e}", job_id=job.job_id, exc_info=True)
        raise HTTPException(status_code=500, detail="Internal conversion error")


@router.get(
    "/convert/{job_id}/download",
    summary="Download converted file",
    description="Download the converted file for a completed job.",
)
async def download_converted_file(job_id: str):
    """Download the converted file."""
    from ..services import JobService, StorageService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]
    storage_service: StorageService = services["storage"]

    job = job_service.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if job.status != JobStatus.COMPLETED:
        raise HTTPException(
            status_code=400,
            detail=f"Job is not completed (status: {job.status.value})",
        )

    if not job.output_path or not os.path.exists(job.output_path):
        raise HTTPException(status_code=404, detail="Output file not found")

    return FileResponse(
        path=job.output_path,
        filename=job.output_filename or "converted.pdf",
        media_type="application/octet-stream",
    )


@router.post(
    "/convert/async",
    response_model=ConversionResponse,
    summary="Submit async conversion",
    description="Submit a document for asynchronous conversion.",
)
async def convert_document_async(
    file: UploadFile = File(..., description="Document file to convert"),
    input_format: Optional[str] = Form(None),
    output_format: str = Form("pdf"),
    quality: str = Form("standard"),
    pdf_compliance: Optional[str] = Form(None),
    timeout: Optional[int] = Form(None),
    callback_url: Optional[str] = Form(None),
) -> ConversionResponse:
    """Submit a document for async conversion. Use /jobs/{id} to check status."""
    from ..services import JobService, StorageService, ValidationService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]
    storage_service: StorageService = services["storage"]
    validation_service: ValidationService = services["validation"]

    content = await file.read()
    filename = sanitize_filename(file.filename or "document.docx")

    detected_format = input_format
    if not detected_format:
        from ..utils.sanitizer import detect_format
        detected_format = detect_format(filename, file.content_type)

    if not detected_format:
        raise HTTPException(status_code=400, detail="Could not determine input format")

    try:
        input_fmt = InputFormat(detected_format)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Unsupported format: {detected_format}")

    try:
        output_fmt = OutputFormat(output_format.lower())
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Unsupported output: {output_format}")

    try:
        quality_level = ConversionQuality(quality.lower())
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid quality: {quality}")

    try:
        validation_service.validate_input_file(
            filename=filename,
            file_size=len(content),
            content_type=file.content_type,
            file_content=content,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    job = job_service.create_job(
        input_format=input_fmt,
        output_format=output_fmt,
        quality=quality_level,
        pdf_compliance=pdf_compliance,
        timeout=timeout or 300,
        callback_url=callback_url,
        input_filename=filename,
        file_size_bytes=len(content),
    )

    storage_service.save_upload(content, filename, job.job_id)

    # Start conversion in background task
    import asyncio
    asyncio.create_task(_run_conversion_async(job.job_id))

    return ConversionResponse(
        job_id=job.job_id,
        status=JobStatus.PENDING,
        message="Conversion job submitted",
        created_at=job.created_at,
    )


async def _run_conversion_async(job_id: str) -> None:
    """Run conversion asynchronously."""
    from ..services import JobService, StorageService
    from ..services.LibreOfficeConverter import LibreOfficeConverter, ConversionError
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]
    storage_service: StorageService = services["storage"]
    converter: LibreOfficeConverter = services["converter"]
    validation_service = services["validation"]

    job = job_service.get_job(job_id)
    if not job:
        return

    try:
        job_service.update_job_status(job_id, JobStatus.RUNNING)

        # Find input file
        input_dir = os.path.join(services["storage"].temp_dir, job_id)
        input_path = None
        if os.path.exists(input_dir):
            for f in os.listdir(input_dir):
                input_path = os.path.join(input_dir, f)
                break

        if not input_path:
            raise Exception("Input file not found")

        output_path = await converter.convert_async(job, input_path)

        # Validate output
        try:
            validation_service.validate_output(output_path, job.output_format)
        except Exception as e:
            logger.warning(f"Output validation warning: {e}", job_id=job_id)

        output_filename = storage_service.get_output_filename(
            job_id,
            job.input_filename or "document",
            job.output_format.value,
        )

        job_service.update_job_status(
            job_id,
            JobStatus.COMPLETED,
            output_path=output_path,
            output_filename=output_filename,
        )

    except ConversionError as e:
        job_service.update_job_status(job_id, JobStatus.FAILED, error=str(e))

    except Exception as e:
        job_service.update_job_status(job_id, JobStatus.FAILED, error=str(e))
        logger.error(f"Async conversion failed: {e}", job_id=job_id, exc_info=True)
