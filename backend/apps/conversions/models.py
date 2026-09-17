"""
PDFWorld Conversions App - Models
"""

import uuid
from django.db import models
from django.contrib.auth.models import User


class ConversionJob(models.Model):
    """Conversion job model with full tracking"""
    
    STATUS_CHOICES = [
        ('queued', 'Queued'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    ]
    
    ENGINE_CHOICES = [
        ('libreoffice', 'LibreOffice'),
        ('client', 'Client-side'),
        ('client-fallback', 'Client Fallback'),
        ('browser', 'Browser Engine'),
    ]
    
    FORMAT_CHOICES = [
        ('pdf', 'PDF'),
        ('docx', 'DOCX'),
        ('pptx', 'PPTX'),
        ('xlsx', 'XLSX'),
        ('xls', 'XLS'),
        ('odt', 'ODT'),
        ('odp', 'ODP'),
        ('ods', 'ODS'),
        ('png', 'PNG'),
        ('jpg', 'JPG'),
        ('html', 'HTML'),
        ('csv', 'CSV'),
        ('txt', 'TXT'),
        ('rtf', 'RTF'),
        ('pdfa', 'PDF/A'),
    ]
    
    # Primary key
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    
    # User link
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='conversion_jobs')
    
    # Conversion ID (for external reference)
    conversion_id = models.CharField(max_length=255, unique=True, db_index=True)
    
    # File information
    original_filename = models.CharField(max_length=500)
    original_format = models.CharField(max_length=20, choices=FORMAT_CHOICES)
    target_format = models.CharField(max_length=20, choices=FORMAT_CHOICES, default='pdf')
    file_size = models.BigIntegerField(default=0)
    
    # Status
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='queued')
    
    # Conversion results
    quality_score = models.FloatField(null=True, blank=True)
    page_count = models.IntegerField(null=True, blank=True)
    blank_pages = models.JSONField(default=list, blank=True)
    conversion_time_ms = models.IntegerField(null=True, blank=True)
    engine = models.CharField(max_length=20, choices=ENGINE_CHOICES, default='libreoffice')
    
    # Error handling
    error_message = models.TextField(blank=True)
    warnings = models.JSONField(default=list, blank=True)
    
    # Timestamps
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'conversions_job'
        verbose_name = 'Conversion Job'
        verbose_name_plural = 'Conversion Jobs'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['status', 'created_at']),
        ]
    
    def __str__(self):
        return f"{self.original_filename} ({self.status}) - {self.user.email}"
    
    @property
    def is_successful(self):
        return self.status == 'completed'
    
    @property
    def processing_time_seconds(self):
        """Return processing time in seconds"""
        if self.conversion_time_ms:
            return self.conversion_time_ms / 1000
        return None
    
    def mark_processing(self):
        """Mark job as processing"""
        from django.utils import timezone
        self.status = 'processing'
        self.started_at = timezone.now()
        self.save(update_fields=['status', 'started_at'])
    
    def mark_completed(self, quality_score=None, page_count=None, blank_pages=None, engine='libreoffice'):
        """Mark job as completed"""
        from django.utils import timezone
        self.status = 'completed'
        self.completed_at = timezone.now()
        self.quality_score = quality_score
        self.page_count = page_count
        self.blank_pages = blank_pages or []
        self.engine = engine
        if self.started_at:
            self.conversion_time_ms = int((self.completed_at - self.started_at).total_seconds() * 1000)
        self.save(update_fields=[
            'status', 'completed_at', 'quality_score', 'page_count', 
            'blank_pages', 'engine', 'conversion_time_ms'
        ])
    
    def mark_failed(self, error_message=''):
        """Mark job as failed"""
        from django.utils import timezone
        self.status = 'failed'
        self.completed_at = timezone.now()
        self.error_message = error_message
        if self.started_at:
            self.conversion_time_ms = int((self.completed_at - self.started_at).total_seconds() * 1000)
        self.save(update_fields=['status', 'completed_at', 'error_message', 'conversion_time_ms'])
    
    def mark_cancelled(self):
        """Mark job as cancelled"""
        from django.utils import timezone
        self.status = 'cancelled'
        self.completed_at = timezone.now()
        self.save(update_fields=['status', 'completed_at'])


class ConversionHistory(models.Model):
    """Conversion history for authenticated users (kept for backward compatibility)"""
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]
    
    ENGINE_CHOICES = [
        ('libreoffice', 'LibreOffice'),
        ('client', 'Client-side'),
        ('client-fallback', 'Client Fallback'),
    ]
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='conversions')
    
    # File information
    original_filename = models.CharField(max_length=500)
    input_format = models.CharField(max_length=20)
    output_format = models.CharField(max_length=20, default='pdf')
    file_size = models.BigIntegerField(default=0)
    
    # Conversion details
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    quality_score = models.FloatField(null=True, blank=True)
    page_count = models.IntegerField(null=True, blank=True)
    blank_pages = models.JSONField(default=list, blank=True)
    conversion_time_ms = models.IntegerField(null=True, blank=True)
    engine = models.CharField(max_length=20, choices=ENGINE_CHOICES, default='libreoffice')
    
    # Error handling
    error_message = models.TextField(blank=True)
    warnings = models.JSONField(default=list, blank=True)
    
    # Metadata
    conversion_id = models.CharField(max_length=255, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'conversions_history'
        verbose_name = 'Conversion History'
        verbose_name_plural = 'Conversion History'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.original_filename} ({self.status}) - {self.user.email}"
    
    @property
    def is_successful(self):
        return self.status == 'completed'
