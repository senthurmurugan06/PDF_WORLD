"""
Job Service.
Manages conversion job lifecycle and status tracking.
"""

from __future__ import annotations

import asyncio
import time
from collections import OrderedDict
from datetime import datetime
from typing import Optional

from ..config.settings import settings
from ..models.schemas import (
    ConversionJob,
    ConversionQuality,
    InputFormat,
    JobStatus,
    OutputFormat,
)
from ..utils.logger import ServiceLogger

logger = ServiceLogger("libreoffice-service.jobs")


class JobService:
    """Manages conversion jobs lifecycle and status."""

    def __init__(self) -> None:
        self._jobs: OrderedDict[str, ConversionJob] = OrderedDict()
        self._max_jobs = 10000
        self._metrics = JobMetrics()

    @property
    def metrics(self) -> JobMetrics:
        return self._metrics

    def create_job(
        self,
        input_format: InputFormat,
        output_format: OutputFormat = OutputFormat.PDF,
        quality: ConversionQuality = ConversionQuality.STANDARD,
        pdf_compliance: Optional[str] = None,
        timeout: int = 300,
        callback_url: Optional[str] = None,
        input_filename: Optional[str] = None,
        file_size_bytes: Optional[int] = None,
    ) -> ConversionJob:
        """Create a new conversion job."""
        job = ConversionJob(
            input_format=input_format,
            output_format=output_format,
            quality=quality,
            pdf_compliance=pdf_compliance,
            timeout=timeout,
            callback_url=callback_url,
            input_filename=input_filename,
            file_size_bytes=file_size_bytes,
        )

        self._jobs[job.job_id] = job

        # Evict old jobs if over limit
        if len(self._jobs) > self._max_jobs:
            self._evict_old_jobs()

        logger.info(
            f"Job created: {job.job_id}",
            job_id=job.job_id,
            input_format=input_format.value,
            output_format=output_format.value,
        )

        self._metrics.total_created += 1

        return job

    def get_job(self, job_id: str) -> Optional[ConversionJob]:
        """Get a job by ID."""
        return self._jobs.get(job_id)

    def update_job_status(
        self,
        job_id: str,
        status: JobStatus,
        error: Optional[str] = None,
        output_path: Optional[str] = None,
        output_filename: Optional[str] = None,
    ) -> Optional[ConversionJob]:
        """Update a job's status."""
        job = self._jobs.get(job_id)
        if not job:
            return None

        job.status = status
        job.error = error

        if status == JobStatus.RUNNING:
            job.started_at = datetime.utcnow()
            job.progress = 10
            self._metrics.total_running += 1

        elif status == JobStatus.COMPLETED:
            job.completed_at = datetime.utcnow()
            job.progress = 100
            if output_path:
                job.output_path = output_path
            if output_filename:
                job.output_filename = output_filename
            if job.started_at:
                duration_ms = (job.completed_at - job.started_at).total_seconds() * 1000
                job.conversion_time_ms = duration_ms
                self._metrics.record_conversion(duration_ms)
            self._metrics.total_running = max(0, self._metrics.total_running - 1)
            self._metrics.total_completed += 1

        elif status == JobStatus.FAILED:
            job.completed_at = datetime.utcnow()
            self._metrics.total_running = max(0, self._metrics.total_running - 1)
            self._metrics.total_failed += 1

        elif status == JobStatus.CANCELLED:
            job.completed_at = datetime.utcnow()
            self._metrics.total_running = max(0, self._metrics.total_running - 1)

        logger.info(
            f"Job status updated: {job_id} -> {status.value}",
            job_id=job_id,
            status=status.value,
        )

        return job

    def update_progress(self, job_id: str, progress: int) -> None:
        """Update job progress (0-100)."""
        job = self._jobs.get(job_id)
        if job:
            job.progress = min(100, max(0, progress))

    def cancel_job(self, job_id: str) -> bool:
        """Cancel a running job."""
        job = self._jobs.get(job_id)
        if not job:
            return False

        if job.status in (JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED):
            return False

        self.update_job_status(job_id, JobStatus.CANCELLED)
        return True

    def get_queue_length(self) -> int:
        """Get number of pending/running jobs."""
        return sum(
            1 for j in self._jobs.values()
            if j.status in (JobStatus.PENDING, JobStatus.RUNNING)
        )

    def get_running_count(self) -> int:
        """Get number of currently running jobs."""
        return sum(1 for j in self._jobs.values() if j.status == JobStatus.RUNNING)

    def get_pending_jobs(self) -> list[ConversionJob]:
        """Get all pending jobs sorted by creation time."""
        return [
            j for j in self._jobs.values()
            if j.status == JobStatus.PENDING
        ]

    def get_all_jobs(self, limit: int = 100) -> list[ConversionJob]:
        """Get recent jobs."""
        jobs = list(self._jobs.values())
        return jobs[-limit:]

    def _evict_old_jobs(self) -> None:
        """Remove oldest completed/failed jobs."""
        to_remove = []
        for job_id, job in self._jobs.items():
            if job.status in (JobStatus.COMPLETED, JobStatus.FAILED, JobStatus.CANCELLED):
                to_remove.append(job_id)
            if len(to_remove) >= 100:
                break

        for job_id in to_remove:
            del self._jobs[job_id]


class JobMetrics:
    """Tracks job conversion metrics."""

    def __init__(self) -> None:
        self.total_created: int = 0
        self.total_running: int = 0
        self.total_completed: int = 0
        self.total_failed: int = 0
        self._conversion_times: list[float] = []
        self._max_times = 1000

    def record_conversion(self, duration_ms: float) -> None:
        """Record a conversion time."""
        self._conversion_times.append(duration_ms)
        if len(self._conversion_times) > self._max_times:
            self._conversion_times = self._conversion_times[-self._max_times:]

    @property
    def average_time_ms(self) -> float:
        """Get average conversion time in ms."""
        if not self._conversion_times:
            return 0.0
        return sum(self._conversion_times) / len(self._conversion_times)

    @property
    def p95_time_ms(self) -> float:
        """Get 95th percentile conversion time."""
        if not self._conversion_times:
            return 0.0
        sorted_times = sorted(self._conversion_times)
        idx = int(len(sorted_times) * 0.95)
        return sorted_times[min(idx, len(sorted_times) - 1)]

    @property
    def p99_time_ms(self) -> float:
        """Get 99th percentile conversion time."""
        if not self._conversion_times:
            return 0.0
        sorted_times = sorted(self._conversion_times)
        idx = int(len(sorted_times) * 0.99)
        return sorted_times[min(idx, len(sorted_times) - 1)]

    @property
    def success_rate(self) -> float:
        """Get success rate as percentage."""
        total = self.total_completed + self.total_failed
        if total == 0:
            return 0.0
        return (self.total_completed / total) * 100

    @property
    def queue_size(self) -> int:
        """Get current queue size (pending jobs)."""
        return self.total_created - self.total_completed - self.total_failed
