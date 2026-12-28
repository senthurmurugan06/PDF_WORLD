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


def _get_conversion_service_url():
    """Conversion service origin (Phase 52 multi-engine service).

    CONVERSION_SERVICE_URL is the canonical variable; the legacy
    LIBREOFFICE_URL is honoured as a fallback for existing deploys.
    """
    return (
        os.getenv('CONVERSION_SERVICE_URL')
        or os.getenv('LIBREOFFICE_URL')
        or 'http://localhost:8000'
    ).rstrip('/')


class ConversionServiceError(Exception):
    """Structured error from the conversion service (or delegation)."""

    def __init__(self, code, message, http_status=None, transient=False):
        super().__init__(message)
        self.code = code
        self.http_status = http_status
        self.transient = transient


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

        # Stage 4: Conversion (50%) - delegated to the conversion
        # service over HTTP; no placeholder output is ever produced.
        job.update_progress(50, 'CONVERSION')
        output_path, conversion_info = _execute_conversion(job, temp_dir, engine)
        engine = conversion_info.get('engine') or engine
        if conversion_info.get('warnings'):
            job.warnings = conversion_info['warnings']
            job.save(update_fields=['warnings'])

        # Stage 5: Quality Validation (75%)
        job.update_progress(75, 'QUALITY_VALIDATION')
        quality = _validate_output_quality(job, output_path, conversion_info)

        # Stage 6: Output Validation (90%)
        job.update_progress(90, 'OUTPUT_VALIDATION')
        output_info = _validate_output(job, output_path)

        # Stage 7: Store Output (95%)
        job.update_progress(95, 'STORING_OUTPUT')
        storage_path = _store_output(job, output_path, conversion_info)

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
            # Original structured code from the conversion service,
            # e.g. ENGINE_DISABLED_LICENCE / SCANNED_PDF_OCR_UNAVAILABLE.
            'service_error_code': getattr(exc, 'code', None),
        }
        job.mark_failed(error_code=error_code, error_message=str(exc)[:1000])

        logger.error('JOB_FAILED', extra={
            'job_id': str(job_id),
            'task_id': task_id,
            'error_code': error_code,
            'error_message': str(exc)[:200],
            'duration_ms': elapsed_ms,
        })

        # Controlled retry: at most ONE retry, transient failures only
        # (service unreachable/timeout). Invalid input, licence gating
        # and unsupported conversions are never retried.
        if _is_transient_error(exc) and self.request.retries < 1:
            raise self.retry(exc=exc, countdown=60)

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
    supported_formats = ['pdf', 'docx', 'pptx', 'xlsx', 'xls', 'doc', 'ppt',
                         'rtf', 'odt', 'ods', 'odp', 'txt', 'html', 'csv']
    if job.input_format.lower() not in supported_formats:
        raise ValueError(f'Unsupported format: {job.input_format}')


def _analyze_document(job, temp_dir):
    """Analyze document structure"""
    return {
        'format': job.input_format,
        'size': job.file_size,
        'complexity': 'MODERATE',
    }


def _target_format_for_job(job):
    """Map a Job to the conversion service targetFormat, or None."""
    target = (getattr(job, 'target_format', '') or '').strip().lower()
    if target in ('pdf', 'docx', 'pptx-visual', 'pptx-editable', 'xlsx'):
        return target
    if target == 'pptx':
        return 'pptx-editable'
    return {
        'WORD_TO_PDF': 'pdf',
        'PPT_TO_PDF': 'pdf',
        'EXCEL_TO_PDF': 'pdf',
        'PDF_TO_WORD': 'docx',
        'PDF_TO_EXCEL': 'xlsx',
        # Editable text is the default expectation for PDF->PPT;
        # set target_format='pptx-visual' for pixel-faithful slides.
        'PDF_TO_PPT': 'pptx-editable',
    }.get(job.job_type)


def _select_engine(job):
    """Expected engine name for the job (service reports the actual)."""
    return {
        'pdf': 'libreoffice',
        'docx': 'pdf2docx',
        'xlsx': 'pdfplumber-excel',
        'pptx-visual': 'pptx-visual',
        'pptx-editable': 'pptx-editable',
    }.get(_target_format_for_job(job), 'unsupported')


def _load_input_bytes(job):
    """Resolve the job's input file bytes, honestly.

    Sources, in order: metadata['input_file_path'] (local file),
    metadata['input_base64'] (server-side callers/tests),
    metadata['file_id'] -> StoredFile in Supabase Storage,
    metadata['input_storage_path'] (local path or Supabase path).
    Raises ConversionServiceError instead of inventing an input.
    """
    import base64 as _b64

    metadata = job.metadata or {}
    local_path = metadata.get('input_file_path')
    if local_path and os.path.exists(local_path):
        with open(local_path, 'rb') as fh:
            return fh.read()
    if metadata.get('input_base64'):
        try:
            return _b64.b64decode(metadata['input_base64'], validate=True)
        except Exception as exc:
            raise ConversionServiceError(
                'INVALID_FILE', 'metadata input_base64 is not valid base64'
            ) from exc
    storage_path = metadata.get('input_storage_path')
    file_id = metadata.get('file_id')
    if file_id and not storage_path:
        try:
            from apps.files.models import StoredFile

            stored = StoredFile.objects.filter(id=file_id, user=job.user).first()
            if stored:
                storage_path = stored.storage_path
        except Exception as exc:
            logger.warning(f'StoredFile lookup failed for job {job.id}: {exc}')
    if storage_path:
        if os.path.exists(storage_path):
            with open(storage_path, 'rb') as fh:
                return fh.read()
        try:
            from apps.files.storage import SupabaseStorageService

            return SupabaseStorageService().download_file(storage_path)
        except Exception as exc:
            raise ConversionServiceError(
                'INVALID_FILE',
                f'Could not download input file from storage: {exc}',
            ) from exc
    raise ConversionServiceError(
        'INVALID_FILE',
        'No input file is attached to this job (metadata has no '
        'input_file_path, file_id or input_storage_path), so there is '
        'nothing to convert.',
    )


def _execute_conversion(job, temp_dir, engine):
    """Delegate conversion to the multi-engine service over HTTP.

    Returns (output_path, info) where info carries the service's real
    engine, qualityScore (0-100), pageCount and warnings.  Structured
    service errors propagate as ConversionServiceError; no placeholder
    output is ever written.
    """
    import base64 as _b64

    import requests

    target_format = _target_format_for_job(job)
    if target_format is None:
        raise ConversionServiceError(
            'UNSUPPORTED_CONVERSION',
            f'Job type {job.job_type} is not supported by the '
            'conversion service.',
        )
    content = _load_input_bytes(job)
    if not content:
        raise ConversionServiceError('INVALID_FILE', 'Input file is empty.')

    url = f'{_get_conversion_service_url()}/api/convert'
    timeout = float(os.getenv('CONVERSION_SERVICE_TIMEOUT_SECONDS', '300'))
    try:
        response = requests.post(
            url,
            json={
                'file': _b64.b64encode(content).decode('ascii'),
                'fileName': job.original_filename,
                'mimeType': (job.metadata or {}).get('mime_type'),
                'targetFormat': target_format,
            },
            timeout=timeout,
        )
    except requests.Timeout as exc:
        raise ConversionServiceError(
            'CONVERSION_TIMEOUT',
            f'Conversion service timed out after {timeout:.0f}s.',
            transient=True,
        ) from exc
    except requests.ConnectionError as exc:
        raise ConversionServiceError(
            'ENGINE_UNAVAILABLE',
            f'Conversion service unreachable at {url}: {exc}',
            transient=True,
        ) from exc

    try:
        payload = response.json()
    except ValueError:
        payload = {}
    if response.status_code != 200 or not payload.get('success'):
        code = payload.get('errorCode') or 'CONVERSION_FAILED'
        errors = payload.get('errors') or [f'Conversion service returned HTTP {response.status_code}']
        raise ConversionServiceError(
            code,
            '; '.join(str(e) for e in errors),
            http_status=response.status_code,
            transient=(
                response.status_code >= 503
                and code in ('ENGINE_UNAVAILABLE', 'CONVERSION_TIMEOUT')
            ),
        )
    try:
        output_bytes = _b64.b64decode(payload['file'], validate=True)
    except Exception as exc:
        raise ConversionServiceError(
            'OUTPUT_VALIDATION_FAILED',
            'Conversion service returned invalid base64 output.',
        ) from exc
    if not output_bytes:
        raise ConversionServiceError(
            'OUTPUT_VALIDATION_FAILED', 'Conversion service returned empty output.'
        )
    output_filename = os.path.basename(payload.get('fileName') or 'output')
    output_path = os.path.join(temp_dir, output_filename)
    with open(output_path, 'wb') as fh:
        fh.write(output_bytes)
    info = {
        'engine': payload.get('engine') or engine,
        'quality_score': payload.get('qualityScore'),
        'page_count': payload.get('pageCount'),
        'warnings': payload.get('warnings') or [],
        'file_name': output_filename,
        'mime_type': payload.get('mimeType'),
    }
    return output_path, info


def _validate_output_quality(job, output_path, conversion_info=None):
    """Real quality figures from the conversion service (not invented)."""
    info = conversion_info or {}
    score = info.get('quality_score')
    return {
        # Job.quality_score is stored 0-1; the service reports 0-100.
        'score': (score / 100.0) if isinstance(score, (int, float)) else None,
        'page_count': info.get('page_count'),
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


def _store_output(job, output_path, conversion_info=None):
    """Store output: Supabase when configured, else local media dir.

    Returns the real storage path of the stored file.
    """
    info = conversion_info or {}
    if getattr(settings, 'SUPABASE_URL', '') and getattr(
        settings, 'SUPABASE_SERVICE_ROLE_KEY', ''
    ):
        try:
            from apps.files.services import FileService

            with open(output_path, 'rb') as fh:
                data = fh.read()
            stored = FileService().upload_output_file(
                job.user,
                str(job.id),
                os.path.basename(output_path),
                data,
                info.get('mime_type') or 'application/octet-stream',
            )
            return stored.storage_path
        except Exception as exc:
            logger.warning(
                f'Supabase output upload failed for job {job.id}, '
                f'falling back to local storage: {exc}'
            )
    media_root = getattr(settings, 'MEDIA_ROOT', '') or (
        Path(settings.BASE_DIR) / 'media'
    )
    dest_dir = Path(media_root) / 'pdfworld_outputs' / str(job.id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / os.path.basename(output_path)
    shutil.copyfile(output_path, dest)
    return str(dest)


def _cleanup_temp_dir(temp_dir):
    """Clean up temporary directory"""
    try:
        if temp_dir and os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)
    except Exception as e:
        logger.warning(f'Failed to cleanup temp dir {temp_dir}: {e}')


def _classify_error(exc):
    """Map an exception to a Job.ErrorCode (original code is kept in
    error_details['service_error_code'])."""
    code = getattr(exc, 'code', None)
    mapping = {
        'INVALID_FILE': Job.ErrorCode.INVALID_FILE,
        'UNSUPPORTED_CONVERSION': Job.ErrorCode.UNSUPPORTED_FORMAT,
        'ENGINE_UNAVAILABLE': Job.ErrorCode.LIBREOFFICE_UNAVAILABLE,
        'ENGINE_DISABLED_LICENCE': Job.ErrorCode.LIBREOFFICE_UNAVAILABLE,
        'SCANNED_PDF_OCR_UNAVAILABLE': Job.ErrorCode.CONVERSION_FAILED,
        'CONVERSION_TIMEOUT': Job.ErrorCode.CONVERSION_TIMEOUT,
        'OUTPUT_VALIDATION_FAILED': Job.ErrorCode.OUTPUT_INVALID,
        'NO_TABLES_FOUND': Job.ErrorCode.CONVERSION_FAILED,
        'CONVERSION_FAILED': Job.ErrorCode.CONVERSION_FAILED,
    }
    if code in mapping:
        return mapping[code]
    error_msg = str(exc).lower()
    if 'timeout' in error_msg or 'timed out' in error_msg:
        return Job.ErrorCode.CONVERSION_TIMEOUT
    if 'not found' in error_msg or 'does not exist' in error_msg:
        return Job.ErrorCode.INVALID_FILE
    if 'unsupported' in error_msg:
        return Job.ErrorCode.UNSUPPORTED_FORMAT
    if 'too large' in error_msg:
        return Job.ErrorCode.FILE_TOO_LARGE
    if 'connection' in error_msg or 'unavailable' in error_msg or 'unreachable' in error_msg:
        return Job.ErrorCode.LIBREOFFICE_UNAVAILABLE
    if 'storage' in error_msg:
        return Job.ErrorCode.STORAGE_FAILED
    return Job.ErrorCode.INTERNAL_ERROR


def _is_transient_error(exc):
    """Only genuinely transient failures may retry (max once)."""
    if isinstance(exc, ConversionServiceError):
        return exc.transient
    error_msg = str(exc).lower()
    return any(p in error_msg for p in ('connection', 'unreachable'))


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
