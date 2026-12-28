"""
Health API endpoint.
"""

from __future__ import annotations

import os
import time
from datetime import datetime

import psutil
from fastapi import APIRouter

from ..models.schemas import HealthResponse, VersionResponse
from ..utils.logger import ServiceLogger

router = APIRouter()
logger = ServiceLogger("libreoffice-service.api.health")

_start_time = time.time()


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health check",
    description="Returns service health status including LibreOffice version and resource usage.",
)
async def health_check():
    """Health check endpoint."""
    from ..main import get_services

    services = get_services()
    converter = services["converter"]
    job_service = services["jobs"]

    # Get system metrics
    memory = psutil.virtual_memory()
    cpu = psutil.cpu_percent(interval=0.1)

    libreoffice_version = converter.get_version()

    return HealthResponse(
        status="healthy",
        libreoffice_version=libreoffice_version,
        service_uptime_seconds=time.time() - _start_time,
        memory_usage_mb=memory.used / (1024 * 1024),
        cpu_usage_percent=cpu,
        queue_length=job_service.get_queue_length(),
        running_jobs=job_service.get_running_count(),
        completed_jobs=job_service.metrics.total_completed,
        failed_jobs=job_service.metrics.total_failed,
        checked_at=datetime.utcnow(),
    )


@router.get(
    "/version",
    response_model=VersionResponse,
    summary="Version info",
    description="Returns service and LibreOffice version information.",
)
async def version_info():
    """Version information endpoint."""
    import sys

    from ..main import get_services

    services = get_services()
    converter = services["converter"]

    libreoffice_version = converter.get_version()

    return VersionResponse(
        service_name="PDFWorld LibreOffice Conversion Service",
        version="1.0.0",
        libreoffice_version=libreoffice_version,
        python_version=f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
        api_version="v1",
    )


@router.get(
    "/ready",
    summary="Readiness check",
    description="Returns 200 when service is ready to accept requests.",
)
async def readiness_check():
    """Kubernetes readiness probe."""
    from ..main import get_services

    services = get_services()
    converter = services["converter"]

    # Check LibreOffice is available
    version = converter.get_version()
    if version == "unknown":
        return {"status": "not_ready", "reason": "LibreOffice not available"}

    # Check queue isn't full
    job_service = services["jobs"]
    if job_service.get_queue_length() > 100:
        return {"status": "not_ready", "reason": "Queue full"}

    return {"status": "ready"}
