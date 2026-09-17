"""
PDFWorld API Security - Models

Security events, abuse blocks, and idempotency tracking.
"""

import uuid
from django.db import models
from django.contrib.auth.models import User


class SecurityEvent(models.Model):
    """Structured security event logging"""

    class EventType(models.TextChoices):
        RATE_LIMITED = 'RATE_LIMITED', 'Rate Limited'
        QUOTA_EXCEEDED = 'QUOTA_EXCEEDED', 'Quota Exceeded'
        UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS', 'Unauthorized Access'
        IDOR_ATTEMPT = 'IDOR_ATTEMPT', 'IDOR Attempt'
        MALFORMED_UPLOAD = 'MALFORMED_UPLOAD', 'Malformed Upload'
        SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY', 'Suspicious Activity'
        AUTH_FAILURE = 'AUTH_FAILURE', 'Authentication Failure'
        ADMIN_AUTH_FAILURE = 'ADMIN_AUTH_FAILURE', 'Admin Authorization Failure'
        FILE_VALIDATION_FAIL = 'FILE_VALIDATION_FAIL', 'File Validation Failure'
        PATH_TRAVERSAL = 'PATH_TRAVERSAL', 'Path Traversal Attempt'
        JOB_FLOOD = 'JOB_FLOOD', 'Job Flood'
        UPLOAD_FLOOD = 'UPLOAD_FLOOD', 'Upload Flood'
        DOWNLOAD_ABUSE = 'DOWNLOAD_ABUSE', 'Download Abuse'
        CONVERSION_ABUSE = 'CONVERSION_ABUSE', 'Conversion Abuse'
        QUEUE_ABUSE = 'QUEUE_ABUSE', 'Queue Abuse'
        ACCOUNT_ABUSE = 'ACCOUNT_ABUSE', 'Account Abuse'
        INPUT_VALIDATION = 'INPUT_VALIDATION', 'Input Validation Failure'
        SECURITY_BLOCK = 'SECURITY_BLOCK', 'Security Block Applied'

    class Severity(models.TextChoices):
        LOW = 'LOW', 'Low'
        MEDIUM = 'MEDIUM', 'Medium'
        HIGH = 'HIGH', 'High'
        CRITICAL = 'CRITICAL', 'Critical'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    event_type = models.CharField(max_length=30, choices=EventType.choices, db_index=True)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.LOW, db_index=True)

    # User context
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='security_events')

    # Request context
    ip_address = models.GenericIPAddressField(null=True, blank=True, db_index=True)
    user_agent = models.CharField(max_length=500, blank=True, default='')
    endpoint = models.CharField(max_length=500, blank=True, default='')
    method = models.CharField(max_length=10, blank=True, default='')
    correlation_id = models.CharField(max_length=100, blank=True, default='')

    # Event details
    detail = models.JSONField(default=dict, blank=True)
    result = models.CharField(max_length=50, blank=True, default='')

    # Rate limit specifics
    limit_type = models.CharField(max_length=50, blank=True, default='')
    limit_value = models.IntegerField(null=True, blank=True)
    window_seconds = models.IntegerField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'api_security_events'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['event_type', 'created_at']),
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['ip_address', 'created_at']),
        ]

    def __str__(self):
        return f'{self.event_type} [{self.severity}] {self.created_at}'


class AbuseBlock(models.Model):
    """Temporary or permanent abuse blocks"""

    class BlockType(models.TextChoices):
        IP = 'IP', 'IP Address'
        USER = 'USER', 'User Account'
        ENDPOINT = 'ENDPOINT', 'Endpoint Specific'

    class Reason(models.TextChoices):
        BRUTE_FORCE = 'BRUTE_FORCE', 'Brute Force Attack'
        UPLOAD_FLOOD = 'UPLOAD_FLOOD', 'Upload Flooding'
        CONVERSION_FLOOD = 'CONVERSION_FLOOD', 'Conversion Flooding'
        DOWNLOAD_FLOOD = 'DOWNLOAD_FLOOD', 'Download Flooding'
        QUEUE_FLOOD = 'QUEUE_FLOOD', 'Queue Flooding'
        MALFORMED_FILES = 'MALFORMED_FILES', 'Repeated Malformed Files'
        IDOR_ATTEMPTS = 'IDOR_ATTEMPTS', 'IDOR Attack Attempts'
        ACCOUNT_ABUSE = 'ACCOUNT_ABUSE', 'Account Abuse'
        ADMIN_ABUSE = 'ADMIN_ABUSE', 'Admin Abuse'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    block_type = models.CharField(max_length=10, choices=BlockType.choices, db_index=True)
    reason = models.CharField(max_length=20, choices=Reason.choices)

    # Block target
    ip_address = models.GenericIPAddressField(null=True, blank=True, db_index=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True, related_name='abuse_blocks')
    endpoint_pattern = models.CharField(max_length=500, blank=True, default='')

    # Duration
    permanent = models.BooleanField(default=False)
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)

    # Metadata
    trigger_event = models.ForeignKey(SecurityEvent, on_delete=models.SET_NULL, null=True, blank=True)
    notes = models.TextField(blank=True, default='')

    # Admin tracking
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='blocks_created')

    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'api_abuse_blocks'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['block_type', 'is_active']),
            models.Index(fields=['ip_address', 'is_active']),
            models.Index(fields=['user', 'is_active']),
        ]

    def __str__(self):
        target = self.ip_address or self.user_id or self.endpoint_pattern
        return f'{self.block_type}:{target} [{self.reason}] active={self.is_active}'


class IdempotencyKey(models.Model):
    """Track idempotency keys for expensive operations"""

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        COMPLETED = 'COMPLETED', 'Completed'
        FAILED = 'FAILED', 'Failed'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    key = models.CharField(max_length=255, db_index=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='idempotency_keys')

    # Operation details
    operation_type = models.CharField(max_length=100)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    # Result
    result = models.JSONField(default=dict, blank=True)
    response_status = models.IntegerField(null=True, blank=True)

    # Expiration
    expires_at = models.DateTimeField(db_index=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'api_idempotency_keys'
        ordering = ['-created_at']
        unique_together = [('key', 'user')]
        indexes = [
            models.Index(fields=['key', 'user']),
            models.Index(fields=['expires_at']),
        ]

    def __str__(self):
        return f'{self.operation_type}:{self.key[:20]}... [{self.status}]'
