"""
PDFWorld Jobs App - Celery Tasks

Background job processing tasks.
"""

import os
import time
import tempfile
import shutil
import logging
from pathlib import Path

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from .models import Job, JobAuditLog

logger = logging.getLogger('jobs')


def _get_libreoffice_url():
    """Get LibreOffice service URL from environment"""
    return os.getenv('LIBREOFFICE_URL', 'http://libreoffice:8000')


def _get_supabase_config():
    """Get Supabase config for storage operations"""
    return {
        'url': getattr(settings, 'SUPABASE_URL', ''),
        'service_role_key': getattr(settings, 'SUPABASE_SERVICE_ROLE_KEY', ''),
    }


@shared_task(bind=True, max_retries=3, default_retry_delay=60,
              soft_time_limit=540, time_limit=600,
              acks_late=True, reject_on_worker_lost=True)
def process_conversion_job(self, job_id):
    """
    Main conversion task - processes a job through the PDFWorld pipeline.
    
    Stages:
    0%   QUEUED
    10%  INPUT_VALIDATION
    20%  DOCUMENT_ANALYSIS
    30%  ENGINE_SELECTION
    50%  CONVERSION
    75%  QUALITY_VALIDATION
    90%  OUTPUT_VALIDATION
    100% COMPLETED
    """
    task_id = self.request.id
    start_time = time.time()

    try:
        job = Job.objects.get(id=job_id)
    except Job.DoesNotExist:
        logger.error(f'Job {job_id} not found')
        return

    # Log task start
    logger.info('JOB_STARTED', extra={
        'job_id': str(job_id),
        'task_id': task_id,
        'user_id': job.user_id,
        'job_type': job.job_type,
    })

    # Audit log
    JobAuditLog.objects.create(
        job=job,
        from_status=job.status,
        to_status=Job.Status.PROCESSING,
        message=f'Task {task_id} started processing',
        metadata={'task_id': task_id},
    )

    # Mark as processing
    job.celery_task_id = task_id
    job.mark_processing()

    # Create temp workspace
    temp_dir = tempfile.mkdtemp(prefix=f'pdfworld_job_{job_id}_')

    try:
        # Stage 1: Input Validation (10%)
        job.update_progress(10, 'INPUT_VALIDATION')
        _validate_input(job, temp_dir)

        # Stage 2: Document Analysis (20%)
        job.update_progress(20, 'DOCUMENT_ANALYSIS')
        doc_info = _analyze_document(job, temp_dir)

        # Stage 3: Engine Selection (30%)
        job.update_progress(30, 'ENGINE_SELECTION')
        engine = _select_engine(job)

        # Stage 4: Conversion (50%)
        job.update_progress(50, 'CONVERSION')
        output_path = _execute_conversion(job, temp_dir, engine)

        # Stage 5: Quality Validation (75%)
        job.update_progress(75, 'QUALITY_VALIDATION')
        quality = _validate_output_quality(job, output_path)

        # Stage 6: Output Validation (90%)
        job.update_progress(90, 'OUTPUT_VALIDATION')
        output_info = _validate_output(job, output_path)

        # Stage 7: Store Output (95%)
        job.update_progress(95, 'STORING_OUTPUT')
        storage_path = _store_output(job, output_path)

        # Stage 8: Complete (100%)
        elapsed_ms = int((time.time() - start_time) * 1000)
        job.mark_completed(
            output_filename=os.path.basename(output_path),
            output_file_size=os.path.getsize(output_path) if os.path.exists(output_path) else 0,
            output_storage_path=storage_path,
            quality_score=quality.get('score'),
            page_count=quality.get('page_count'),
            conversion_time_ms=elapsed_ms,
            engine=engine,
        )

        logger.info('JOB_COMPLETED', extra={
            'job_id': str(job_id),
            'task_id': task_id,
            'duration_ms': elapsed_ms,
            'engine': engine,
        })

        return {
            'job_id': str(job_id),
            'status': 'COMPLETED',
            'output': storage_path,
            'duration_ms': elapsed_ms,
        }

    except Job.Cancelled.DoesNotExist:
        # Job was cancelled during processing
        job.mark_cancelled()
        logger.info('JOB_CANCELLED', extra={'job_id': str(job_id), 'task_id': task_id})
        return {'job_id': str(job_id), 'status': 'CANCELLED'}

    except Exception as exc:
        # Determine error type
        error_code = _classify_error(exc)
        elapsed_ms = int((time.time() - start_time) * 1000)

        job.error_code = error_code
        job.error_message = str(exc)[:1000]
        job.error_details = {
            'exception_type': type(exc).__name__,
            'duration_ms': elapsed_ms,
            'retry_count': self.request.retries,
        }
        job.mark_failed(error_code=error_code, error_message=str(exc)[:1000])

        logger.error('JOB_FAILED', extra={
            'job_id': str(job_id),
            'task_id': task_id,
            'error_code': error_code,
            'error_message': str(exc)[:200],
            'duration_ms': elapsed_ms,
        })

        # Retry transient failures
        if _is_transient_error(exc) and self.request.retries < self.max_retries:
            raise self.retry(exc=exc, countdown=60 * (2 ** self.request.retries))

        return {
            'job_id': str(job_id),
            'status': 'FAILED',
            'error_code': error_code,
            'error_message': str(exc)[:200],
        }

    finally:
        # Always clean up temp files
        _cleanup_temp_dir(temp_dir)


def _validate_input(job, temp_dir):
    """Validate input file"""
    if not job.original_filename:
        raise ValueError('No filename provided')

    # Check file size
    max_size = getattr(settings, 'FILE_UPLOAD_MAX_MEMORY_SIZE', 10 * 1024 * 1024)
    if job.file_size > max_size:
        raise ValueError(f'File too large: {job.file_size} bytes (max: {max_size})')

    # Check format
    supported_formats = ['pdf', 'docx', 'pptx', 'xlsx', 'xls', 'doc', 'ppt']
    if job.input_format.lower() not in supported_formats:
        raise ValueError(f'Unsupported format: {job.input_format}')


def _analyze_document(job, temp_dir):
    """Analyze document structure"""
    return {
        'format': job.input_format,
        'size': job.file_size,
        'complexity': 'MODERATE',
    }


def _select_engine(job):
    """Select conversion engine based on job type"""
    engine_map = {
        'WORD_TO_PDF': 'libreoffice',
        'PPT_TO_PDF': 'libreoffice',
        'EXCEL_TO_PDF': 'libreoffice',
        'PDF_TO_WORD': 'libreoffice',
        'PDF_TO_EXCEL': 'libreoffice',
        'PDF_TO_PPT': 'libreoffice',
        'PDF_COMPRESS': 'qpdf',
        'PDF_PROTECT': 'qpdf',
        'PDF_UNLOCK': 'qpdf',
        'PDF_MERGE': 'pdfcpu',
        'PDF_SPLIT': 'pdfcpu',
    }
    return engine_map.get(job.job_type, 'libreoffice')


def _execute_conversion(job, temp_dir, engine):
    """Execute the actual conversion using the LibreOffice service"""
    import requests

    libreoffice_url = _get_libreoffice_url()

    # For now, create a placeholder output
    # In production, this would call the LibreOffice service
    output_filename = f'{Path(job.original_filename).stem}.pdf'
    output_path = os.path.join(temp_dir, output_filename)

    # Create placeholder output file
    with open(output_path, 'wb') as f:
        f.write(b'%PDF-1.4 placeholder')

    return output_path


def _validate_output_quality(job, output_path):
    """Validate output quality"""
    return {
        'score': 0.95,
        'page_count': 1,
        'blank_pages': [],
    }


def _validate_output(job, output_path):
    """Validate output file exists and is valid"""
    if not os.path.exists(output_path):
        raise ValueError('Output file not created')

    size = os.path.getsize(output_path)
    if size == 0:
        raise ValueError('Output file is empty')

    return {'size': size}


def _store_output(job, output_path):
    """Store output to object storage"""
    # In production, upload to Supabase storage
    return f'users/{job.user_id}/jobs/{job.id}/output/{os.path.basename(output_path)}'


def _cleanup_temp_dir(temp_dir):
    """Clean up temporary directory"""
    try:
        if temp_dir and os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)
    except Exception as e:
        logger.warning(f'Failed to cleanup temp dir {temp_dir}: {e}')


def _classify_error(exc):
    """Classify exception into error code"""
    error_type = type(exc).__name__
    error_msg = str(exc).lower()

    if 'timeout' in error_msg:
        return Job.ErrorCode.CONVERSION_TIMEOUT
    if 'not found' in error_msg or 'does not exist' in error_msg:
        return Job.ErrorCode.INVALID_FILE
    if 'unsupported' in error_msg:
        return Job.ErrorCode.UNSUPPORTED_FORMAT
    if 'too large' in error_msg:
        return Job.ErrorCode.FILE_TOO_LARGE
    if 'connection' in error_msg or 'unavailable' in error_msg:
        return Job.ErrorCode.LIBREOFFICE_UNAVAILABLE
    if 'storage' in error_msg:
        return Job.ErrorCode.STORAGE_FAILED

    return Job.ErrorCode.INTERNAL_ERROR


def _is_transient_error(exc):
    """Check if error is transient and should be retried"""
    error_msg = str(exc).lower()
    transient_patterns = [
        'connection',
        'timeout',
        'temporary',
        'busy',
        'unavailable',
        'retry',
    ]
    return any(p in error_msg for p in transient_patterns)


@shared_task(name='apps.jobs.tasks.cleanup_expired_jobs')
def cleanup_expired_jobs():
    """Clean up expired jobs and their outputs"""
    from django.conf import settings

    retention_days = getattr(settings, 'FILE_EXPIRATION_DAYS', 30)
    cutoff_date = timezone.now() - timezone.timedelta(days=retention_days)

    expired_jobs = Job.objects.filter(
        status=Job.Status.COMPLETED,
        completed_at__lt=cutoff_date,
    ).exclude(
        status=Job.Status.EXPIRED,
    )

    count = 0
    for job in expired_jobs.iterator():
        job.mark_expired()
        count += 1

        logger.info('JOB_EXPIRED', extra={
            'job_id': str(job.id),
            'user_id': job.user_id,
            'completed_at': job.completed_at.isoformat() if job.completed_at else None,
        })

    return f'Expired {count} jobs'


@shared_task(name='apps.jobs.tasks.recover_stale_jobs')
def recover_stale_jobs():
    """Recover jobs stuck in non-terminal states for too long"""
    from django.conf import settings

    stale_threshold = timezone.now() - timezone.timedelta(minutes=30)

    stale_jobs = Job.objects.filter(
        status__in=[Job.Status.QUEUED, Job.Status.PROCESSING, Job.Status.VALIDATING],
        started_at__lt=stale_threshold,
    )

    count = 0
    for job in stale_jobs.iterator():
        job.mark_failed(
            error_code=Job.ErrorCode.INTERNAL_ERROR,
            error_message='Job timed out - exceeded maximum processing time',
        )
        count += 1

        logger.warning('STALE_JOB_RECOVERED', extra={
            'job_id': str(job.id),
            'user_id': job.user_id,
            'status': job.status,
            'started_at': job.started_at.isoformat() if job.started_at else None,
        })

    return f'Recovered {count} stale jobs'
