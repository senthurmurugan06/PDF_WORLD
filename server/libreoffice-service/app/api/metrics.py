"""
Metrics API endpoint.
Exposes service metrics for monitoring.
"""

from __future__ import annotations

import time

import psutil
from fastapi import APIRouter

from ..models.schemas import MetricsResponse
from ..utils.logger import ServiceLogger

router = APIRouter()
logger = ServiceLogger("libreoffice-service.api.metrics")

_start_time = time.time()


@router.get(
    "/metrics",
    response_model=MetricsResponse,
    summary="Service metrics",
    description="Returns detailed service metrics for monitoring.",
)
async def get_metrics():
    """Get service metrics."""
    from ..services import JobService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]
    metrics = job_service.metrics

    memory = psutil.virtual_memory()
    cpu = psutil.cpu_percent(interval=0.1)

    return MetricsResponse(
        total_conversions=metrics.total_created,
        successful_conversions=metrics.total_completed,
        failed_conversions=metrics.total_failed,
        success_rate=metrics.success_rate,
        average_conversion_time_ms=metrics.average_time_ms,
        p95_conversion_time_ms=metrics.p95_time_ms,
        p99_conversion_time_ms=metrics.p99_time_ms,
        memory_usage_mb=memory.used / (1024 * 1024),
        cpu_usage_percent=cpu,
        queue_size=job_service.get_queue_length(),
        active_workers=job_service.get_running_count(),
        uptime_seconds=time.time() - _start_time,
    )


@router.get(
    "/metrics/storage",
    summary="Storage metrics",
    description="Returns storage usage metrics.",
)
async def get_storage_metrics():
    """Get storage metrics."""
    from ..services import StorageService
    from ..main import get_services

    services = get_services()
    storage: StorageService = services["storage"]

    return storage.get_storage_stats()
