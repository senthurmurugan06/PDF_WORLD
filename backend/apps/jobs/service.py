"""
PDFWorld Jobs App - Service Layer

Service for managing jobs lifecycle.
"""

import logging
import uuid
from datetime import timedelta
from typing import Optional

from django.conf import settings
from django.contrib.auth.models import User
from django.utils import timezone

from .models import Job, JobAuditLog

logger = logging.getLogger('jobs')


class JobService:
    """Service for managing jobs lifecycle"""

    def __init__(self):
        self._celery_app = None

    @property
    def celery_app(self):
        """Lazy-load Celery app"""
        if self._celery_app is None:
            try:
                from config.celery import app
                self._celery_app = app
            except ImportError:
                logger.warning('Celery not configured')
                return None
        return self._celery_app

    def create_job(self, user: User, job_type: str, file_id: str,
                   original_filename: str, input_format: str,
                   file_size: int, target_format: str = '') -> Job:
        """
        Create a new job and queue it for processing
        
        Args:
            user: User creating the job
            job_type: Type of conversion job
            file_id: ID of uploaded file in storage
            original_filename: Original filename
            input_format: Input file format
            file_size: Input file size in bytes
            target_format: Target output format
            
        Returns:
            Created Job instance
        """
        # Generate unique job ID
        job_id = uuid.uuid4()

        # Set expiration (30 days default)
        expiration_days = getattr(settings, 'FILE_EXPIRATION_DAYS', 30)
        expires_at = timezone.now() + timedelta(days=expiration_days)

        # Create job
        job = Job(
            id=job_id,
            user=user,
            job_type=job_type,
            original_filename=original_filename,
            input_format=input_format,
            target_format=target_format,
            file_size=file_size,
            status=Job.Status.QUEUED,
            expires_at=expires_at,
            metadata={
                'file_id': file_id,
                'user_email': user.email,
            },
        )
        job.save()

        # Audit log
        JobAuditLog.objects.create(
            job=job,
            from_status='',
            to_status=Job.Status.QUEUED,
            message=f'Job created by {user.username}',
            metadata={'file_id': file_id},
        )

        logger.info('JOB_CREATED', extra={
            'job_id': str(job.id),
            'user_id': user.id,
            'job_type': job_type,
            'file_size': file_size,
        })

        # Queue for processing
        self._queue_job(job)

        return job

    def get_job(self, job_id: str, user: Optional[User] = None) -> Optional[Job]:
        """
        Get a job by ID
        
        Args:
            job_id: Job UUID
            user: Optional user to filter by
            
        Returns:
            Job instance or None
        """
        try:
            job = Job.objects.get(id=job_id)
            if user and job.user != user:
                return None
            return job
        except Job.DoesNotExist:
            return None

    def get_user_jobs(self, user: User, status: Optional[str] = None,
                      job_type: Optional[str] = None, limit: int = 50) -> list:
        """
        Get jobs for a user
        
        Args:
            user: User instance
            status: Optional status filter
            job_type: Optional job type filter
            limit: Maximum number of jobs to return
            
        Returns:
            List of Job instances
        """
        queryset = Job.objects.filter(user=user)
        
        if status:
            queryset = queryset.filter(status=status)
        if job_type:
            queryset = queryset.filter(job_type=job_type)
        
        return queryset[:limit]

    def cancel_job(self, job_id: str, user: User) -> bool:
        """
        Cancel a job
        
        Args:
            job_id: Job UUID
            user: User requesting cancellation
            
        Returns:
            True if cancelled, False if not found or not cancellable
        """
        job = self.get_job(job_id, user)
        if not job:
            return False

        if job.is_terminal:
            return False

        # Revoke Celery task if running
        if job.celery_task_id and self.celery_app:
            try:
                self.celery_app.control.revoke(
                    job.celery_task_id,
                    terminate=True,
                    signal='SIGTERM',
                )
            except Exception as e:
                logger.warning(f'Failed to revoke task {job.celery_task_id}: {e}')

        job.mark_cancelled()

        # Audit log
        JobAuditLog.objects.create(
            job=job,
            from_status=job.status,
            to_status=Job.Status.CANCELLED,
            message=f'Job cancelled by user {user.username}',
        )

        logger.info('JOB_CANCELLED', extra={
            'job_id': str(job.id),
            'user_id': user.id,
        })

        return True

    def _queue_job(self, job: Job):
        """Queue job for Celery processing"""
        if not self.celery_app:
            logger.warning(f'Celery not available, job {job.id} queued but not dispatched')
            return

        try:
            from .tasks import process_conversion_job
            
            task = process_conversion_job.delay(str(job.id))
            job.celery_task_id = task.id
            job.save(update_fields=['celery_task_id'])

            logger.info('JOB_QUEUED', extra={
                'job_id': str(job.id),
                'task_id': task.id,
            })

        except Exception as e:
            logger.error(f'Failed to queue job {job.id}: {e}')
            job.mark_failed(
                error_code=Job.ErrorCode.INTERNAL_ERROR,
                error_message=f'Failed to queue job: {str(e)[:200]}',
            )

    def get_user_stats(self, user: User) -> dict:
        """
        Get job statistics for a user
        
        Args:
            user: User instance
            
        Returns:
            Dictionary with job statistics
        """
        from django.db.models import Count, Sum, Avg, Q

        stats = Job.objects.filter(user=user).aggregate(
            total_jobs=Count('id'),
            completed_jobs=Count('id', filter=Q(status=Job.Status.COMPLETED)),
            failed_jobs=Count('id', filter=Q(status=Job.Status.FAILED)),
            processing_jobs=Count('id', filter=Q(status=Job.Status.PROCESSING)),
            total_conversions=Sum('conversion_time_ms'),
            avg_conversion_time=Avg('conversion_time_ms'),
            total_output_size=Sum('output_file_size'),
        )

        return {
            'total_jobs': stats['total_jobs'] or 0,
            'completed_jobs': stats['completed_jobs'] or 0,
            'failed_jobs': stats['failed_jobs'] or 0,
            'processing_jobs': stats['processing_jobs'] or 0,
            'total_conversions_ms': stats['total_conversions'] or 0,
            'avg_conversion_time_ms': round(stats['avg_conversion_time'] or 0, 2),
            'total_output_size': stats['total_output_size'] or 0,
        }
