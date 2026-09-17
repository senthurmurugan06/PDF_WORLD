"""
PDFWorld Files App - Models

StoredFile tracks all files in Supabase Storage.
No binaries in PostgreSQL - only metadata and paths.
"""

import uuid
from django.db import models
from django.contrib.auth.models import User


class StoredFile(models.Model):
    """File stored in Supabase Storage with metadata tracking"""

    FILE_ROLE_CHOICES = [
        ('input', 'Input'),
        ('output', 'Output'),
    ]

    STATUS_CHOICES = [
        ('active', 'Active'),
        ('deleted', 'Deleted'),
        ('expired', 'Expired'),
    ]

    # Primary key
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # Ownership
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='stored_files')

    # Linked conversion
    conversion_job = models.ForeignKey(
        'conversions.ConversionJob',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='stored_files',
    )

    # File metadata
    original_filename = models.CharField(max_length=500)
    storage_path = models.CharField(max_length=1000, db_index=True)
    file_type = models.CharField(max_length=20, help_text='File extension without dot (pdf, docx, etc.)')
    mime_type = models.CharField(max_length=200)
    file_size = models.BigIntegerField(default=0)
    checksum = models.CharField(max_length=64, blank=True, db_index=True, help_text='SHA-256 hex digest')

    # Role and status
    file_role = models.CharField(max_length=10, choices=FILE_ROLE_CHOICES)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'files_stored_file'
        verbose_name = 'Stored File'
        verbose_name_plural = 'Stored Files'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['user', 'file_role']),
            models.Index(fields=['conversion_job']),
            models.Index(fields=['checksum']),
        ]

    def __str__(self):
        return f"{self.original_filename} ({self.file_role}) - {self.user.email}"

    @property
    def is_expired(self):
        if self.expires_at:
            from django.utils import timezone
            return timezone.now() > self.expires_at
        return False

    @property
    def is_downloadable(self):
        return self.status == 'active' and not self.is_expired

    @property
    def bucket_name(self):
        return 'pdfworld-inputs' if self.file_role == 'input' else 'pdfworld-outputs'

    def soft_delete(self):
        """Mark file as deleted without removing from storage"""
        from django.utils import timezone
        self.status = 'deleted'
        self.deleted_at = timezone.now()
        self.save(update_fields=['status', 'deleted_at'])
