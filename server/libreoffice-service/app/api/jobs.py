"""
Jobs API endpoint.
Manages job status and lifecycle.
"""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models.schemas import ErrorResponse, JobCancelResponse, JobStatus, JobStatusResponse
from ..utils.logger import ServiceLogger

router = APIRouter()
logger = ServiceLogger("libreoffice-service.api.jobs")


@router.get(
    "/jobs/{job_id}",
    response_model=JobStatusResponse,
    responses={
        404: {"model": ErrorResponse},
    },
    summary="Get job status",
    description="Returns the current status of a conversion job.",
)
async def get_job_status(job_id: str):
    """Get the status of a conversion job."""
    from ..services import JobService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]

    job = job_service.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

    return JobStatusResponse(
        job_id=job.job_id,
        status=job.status,
        progress=job.progress,
        created_at=job.created_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
        input_filename=job.input_filename,
        input_format=job.input_format.value if job.input_format else None,
        output_format=job.output_format.value if job.output_format else None,
        output_filename=job.output_filename,
        file_size_bytes=job.file_size_bytes,
        error=job.error,
        retry_count=job.retry_count,
    )


@router.post(
    "/jobs/{job_id}/cancel",
    response_model=JobCancelResponse,
    responses={
        404: {"model": ErrorResponse},
        400: {"model": ErrorResponse},
    },
    summary="Cancel a job",
    description="Cancel a running or pending conversion job.",
)
async def cancel_job(job_id: str):
    """Cancel a conversion job."""
    from ..services import JobService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]

    job = job_service.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

    success = job_service.cancel_job(job_id)
    if not success:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot cancel job in status: {job.status.value}",
        )

    return JobCancelResponse(
        job_id=job_id,
        status=JobStatus.CANCELLED,
        message="Job cancelled successfully",
    )


@router.get(
    "/jobs",
    summary="List recent jobs",
    description="Returns a list of recent conversion jobs.",
)
async def list_jobs(limit: int = 50):
    """List recent jobs."""
    from ..services import JobService
    from ..main import get_services

    services = get_services()
    job_service: JobService = services["jobs"]

    jobs = job_service.get_all_jobs(limit=limit)

    return {
        "jobs": [
            {
                "job_id": j.job_id,
                "status": j.status.value,
                "progress": j.progress,
                "created_at": j.created_at.isoformat() if j.created_at else None,
                "input_filename": j.input_filename,
                "input_format": j.input_format.value if j.input_format else None,
                "output_format": j.output_format.value if j.output_format else None,
            }
            for j in jobs
        ],
        "total": len(jobs),
    }
