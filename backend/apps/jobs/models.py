"""
PDFWorld Jobs App - Models

Persistent job tracking for background processing.
"""

import uuid
from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone


class Job(models.Model):
    """
    Persistent job model for background processing.
    
    Tracks the complete lifecycle of async jobs from creation
    through processing to completion or failure.
    """

    class Status(models.TextChoices):
        QUEUED = 'QUEUED', 'Queued'
        PROCESSING = 'PROCESSING', 'Processing'
        VALIDATING = 'VALIDATING', 'Validating'
        COMPLETED = 'COMPLETED', 'Completed'
        FAILED = 'FAILED', 'Failed'
        CANCELLED = 'CANCELLED', 'Cancelled'
        EXPIRED = 'EXPIRED', 'Expired'

    class JobType(models.TextChoices):
        # PDF conversions
        PDF_TO_WORD = 'PDF_TO_WORD', 'PDF to Word'
        PDF_TO_EXCEL = 'PDF_TO_EXCEL', 'PDF to Excel'
        PDF_TO_PPT = 'PDF_TO_PPT', 'PDF to PowerPoint'
        # Office conversions
        WORD_TO_PDF = 'WORD_TO_PDF', 'Word to PDF'
        PPT_TO_PDF = 'PPT_TO_PDF', 'PowerPoint to PDF'
        EXCEL_TO_PDF = 'EXCEL_TO_PDF', 'Excel to PDF'
        # PDF operations
        PDF_MERGE = 'PDF_MERGE', 'PDF Merge'
        PDF_SPLIT = 'PDF_SPLIT', 'PDF Split'
        PDF_COMPRESS = 'PDF_COMPRESS', 'PDF Compress'
        PDF_PROTECT = 'PDF_PROTECT', 'PDF Protect'
        PDF_UNLOCK = 'PDF_UNLOCK', 'PDF Unlock'
        PDF_SIGN = 'PDF_SIGN', 'PDF Sign'
        PDF_REDACT = 'PDF_REDACT', 'PDF Redact'
        # AI/OCR
        PDF_OCR = 'PDF_OCR', 'PDF OCR'
        PDF_TRANSLATE = 'PDF_TRANSLATE', 'PDF Translate'
        PDF_SUMMARIZE = 'PDF_SUMMARIZE', 'PDF Summarize'
        PDF_CHAT = 'PDF_CHAT', 'PDF Chat'

    class ErrorCode(models.TextChoices):
        INVALID_FILE = 'INVALID_FILE', 'Invalid file'
        UNSUPPORTED_FORMAT = 'UNSUPPORTED_FORMAT', 'Unsupported format'
        FILE_TOO_LARGE = 'FILE_TOO_LARGE', 'File too large'
        CONVERSION_FAILED = 'CONVERSION_FAILED', 'Conversion failed'
        LIBREOFFICE_UNAVAILABLE = 'LIBREOFFICE_UNAVAILABLE', 'LibreOffice unavailable'
        CONVERSION_TIMEOUT = 'CONVERSION_TIMEOUT', 'Conversion timeout'
        OUTPUT_INVALID = 'OUTPUT_INVALID', 'Output invalid'
        STORAGE_FAILED = 'STORAGE_FAILED', 'Storage failed'
        QUOTA_EXCEEDED = 'QUOTA_EXCEEDED', 'Quota exceeded'
        JOB_CANCELLED = 'JOB_CANCELLED', 'Job cancelled'
        INTERNAL_ERROR = 'INTERNAL_ERROR', 'Internal error'

    # Primary key
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # Ownership
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='jobs')

    # Job details
    job_type = models.CharField(max_length=30, choices=JobType.choices)
    original_filename = models.CharField(max_length=500)
    input_format = models.CharField(max_length=20)
    target_format = models.CharField(max_length=20, blank=True, default='')
    file_size = models.BigIntegerField(default=0)

    # Status tracking
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.QUEUED, db_index=True)
    progress = models.IntegerField(default=0, help_text='Progress percentage 0-100')
    current_stage = models.CharField(max_length=50, blank=True, default='')

    # Celery integration
    celery_task_id = models.CharField(max_length=255, blank=True, default='', db_index=True)
    retry_count = models.IntegerField(default=0)
    max_retries = models.IntegerField(default=3)

    # Output
    output_filename = models.CharField(max_length=500, blank=True, default='')
    output_file_size = models.BigIntegerField(default=0)
    output_storage_path = models.CharField(max_length=1000, blank=True, default='')

    # Quality metrics
    quality_score = models.FloatField(null=True, blank=True)
    page_count = models.IntegerField(null=True, blank=True)
    conversion_time_ms = models.IntegerField(null=True, blank=True)
    engine = models.CharField(max_length=50, blank=True, default='')

    # Error handling
    error_code = models.CharField(max_length=50, choices=ErrorCode.choices, blank=True, default='')
    error_message = models.TextField(blank=True, default='')
    error_details = models.JSONField(default=dict, blank=True)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    # Metadata
    metadata = models.JSONField(default=dict, blank=True)
    warnings = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = 'jobs_job'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['status', 'created_at']),
            models.Index(fields=['celery_task_id']),
            models.Index(fields=['job_type', 'status']),
        ]

    def __str__(self):
        return f'{self.job_type} ({self.id}) - {self.status}'

    def mark_processing(self):
        """Transition to PROCESSING state"""
        self.status = self.Status.PROCESSING
        self.started_at = timezone.now()
        self.progress = 10
        self.current_stage = 'PROCESSING'
        self.save(update_fields=['status', 'started_at', 'progress', 'current_stage'])

    def mark_validating(self):
        """Transition to VALIDATING state"""
        self.status = self.Status.VALIDATING
        self.progress = 75
        self.current_stage = 'VALIDATING'
        self.save(update_fields=['status', 'progress', 'current_stage'])

    def mark_completed(self, output_filename='', output_file_size=0,
                       output_storage_path='', quality_score=None,
                       page_count=None, conversion_time_ms=None, engine=''):
        """Transition to COMPLETED state"""
        self.status = self.Status.COMPLETED
        self.progress = 100
        self.completed_at = timezone.now()
        self.output_filename = output_filename
        self.output_file_size = output_file_size
        self.output_storage_path = output_storage_path
        self.quality_score = quality_score
        self.page_count = page_count
        self.conversion_time_ms = conversion_time_ms
        self.engine = engine
        self.current_stage = 'COMPLETED'
        self.save(update_fields=[
            'status', 'progress', 'completed_at', 'output_filename',
            'output_file_size', 'output_storage_path', 'quality_score',
            'page_count', 'conversion_time_ms', 'engine', 'current_stage',
        ])

    def mark_failed(self, error_code='', error_message='', error_details=None):
        """Transition to FAILED state"""
        self.status = self.Status.FAILED
        self.completed_at = timezone.now()
        self.error_code = error_code
        self.error_message = error_message
        self.error_details = error_details or {}
        self.current_stage = 'FAILED'
        self.save(update_fields=[
            'status', 'completed_at', 'error_code', 'error_message',
            'error_details', 'current_stage',
        ])

    def mark_cancelled(self):
        """Transition to CANCELLED state"""
        self.status = self.Status.CANCELLED
        self.completed_at = timezone.now()
        self.error_code = self.ErrorCode.JOB_CANCELLED
        self.error_message = 'Job cancelled by user'
        self.current_stage = 'CANCELLED'
        self.save(update_fields=[
            'status', 'completed_at', 'error_code', 'error_message', 'current_stage',
        ])

    def mark_expired(self):
        """Transition to EXPIRED state"""
        self.status = self.Status.EXPIRED
        self.completed_at = timezone.now()
        self.current_stage = 'EXPIRED'
        self.save(update_fields=['status', 'completed_at', 'current_stage'])

    def update_progress(self, progress, stage=''):
        """Update progress percentage and stage"""
        self.progress = min(100, max(0, progress))
        if stage:
            self.current_stage = stage
        self.save(update_fields=['progress', 'current_stage'])

    @property
    def is_terminal(self):
        """Check if job is in a terminal state"""
        return self.status in (
            self.Status.COMPLETED,
            self.Status.FAILED,
            self.Status.CANCELLED,
            self.Status.EXPIRED,
        )

    @property
    def processing_time_seconds(self):
        """Calculate processing time in seconds"""
        if self.started_at and self.completed_at:
            return (self.completed_at - self.started_at).total_seconds()
        return None


class JobAuditLog(models.Model):
    """Audit log for job state transitions"""

    id = models.BigAutoField(primary_key=True)
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='audit_logs')
    from_status = models.CharField(max_length=20, blank=True, default='')
    to_status = models.CharField(max_length=20)
    message = models.TextField(blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'jobs_audit_log'
        ordering = ['-created_at']

    def __str__(self):
        return f'Job {self.job.id}: {self.from_status} -> {self.to_status}'
