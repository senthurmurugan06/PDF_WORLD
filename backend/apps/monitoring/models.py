"""
PDFWorld Monitoring - Models

Audit logs, alerts, and system events.
"""

import uuid
from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone


class AuditLog(models.Model):
    """Audit log for sensitive administrative operations"""

    class ActionType(models.TextChoices):
        JOB_RETRY = 'JOB_RETRY', 'Job Retry'
        JOB_CANCEL = 'JOB_CANCEL', 'Job Cancel'
        QUOTA_MODIFY = 'QUOTA_MODIFY', 'Quota Modification'
        USER_ACCESS_CHANGE = 'USER_ACCESS_CHANGE', 'User Access Change'
        SYSTEM_CONFIG_CHANGE = 'SYSTEM_CONFIG_CHANGE', 'System Config Change'
        ADMIN_LOGIN = 'ADMIN_LOGIN', 'Admin Login'
        DATA_EXPORT = 'DATA_EXPORT', 'Data Export'
        USER_SUSPEND = 'USER_SUSPEND', 'User Suspension'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='audit_logs')
    action_type = models.CharField(max_length=30, choices=ActionType.choices)
    target_type = models.CharField(max_length=50, blank=True, default='')
    target_id = models.CharField(max_length=255, blank=True, default='')
    description = models.TextField(blank=True, default='')
    metadata = models.JSONField(default=dict, blank=True)
    request_id = models.CharField(max_length=64, blank=True, default='')
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=500, blank=True, default='')
    result = models.CharField(max_length=20, default='success')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'monitoring_audit_log'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['action_type', 'created_at']),
            models.Index(fields=['actor', 'created_at']),
            models.Index(fields=['target_type', 'target_id']),
        ]

    def __str__(self):
        return f'{self.action_type} by {self.actor} at {self.created_at}'


class AlertRecord(models.Model):
    """Record of triggered alerts"""

    class Severity(models.TextChoices):
        INFO = 'INFO', 'Info'
        WARNING = 'WARNING', 'Warning'
        CRITICAL = 'CRITICAL', 'Critical'

    class AlertType(models.TextChoices):
        API_DOWN = 'API_DOWN', 'API Down'
        DATABASE_UNAVAILABLE = 'DATABASE_UNAVAILABLE', 'Database Unavailable'
        REDIS_UNAVAILABLE = 'REDIS_UNAVAILABLE', 'Redis Unavailable'
        NO_CELERY_WORKERS = 'NO_CELERY_WORKERS', 'No Celery Workers'
        QUEUE_OVERLOAD = 'QUEUE_OVERLOAD', 'Queue Overload'
        HIGH_CONVERSION_FAILURE_RATE = 'HIGH_CONVERSION_FAILURE_RATE', 'High Conversion Failure Rate'
        LIBREOFFICE_UNAVAILABLE = 'LIBREOFFICE_UNAVAILABLE', 'LibreOffice Unavailable'
        STORAGE_FAILURE = 'STORAGE_FAILURE', 'Storage Failure'
        HIGH_MEMORY = 'HIGH_MEMORY', 'High Memory Usage'
        LOW_DISK_SPACE = 'LOW_DISK_SPACE', 'Low Disk Space'
        STUCK_JOBS = 'STUCK_JOBS', 'Stuck Jobs Detected'
        HIGH_LATENCY = 'HIGH_LATENCY', 'High Latency'
        WORKER_DISAPPEARED = 'WORKER_DISAPPEARED', 'Worker Disappeared'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    alert_type = models.CharField(max_length=40, choices=AlertType.choices, db_index=True)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.WARNING)
    message = models.TextField()
    details = models.JSONField(default=dict, blank=True)
    resolved = models.BooleanField(default=False)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'monitoring_alert_record'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['alert_type', 'resolved']),
            models.Index(fields=['severity', 'created_at']),
        ]

    def __str__(self):
        return f'[{self.severity}] {self.alert_type}: {self.message[:80]}'

    def resolve(self, user=None):
        self.resolved = True
        self.resolved_at = timezone.now()
        self.resolved_by = user
        self.save(update_fields=['resolved', 'resolved_at', 'resolved_by'])


class SystemEvent(models.Model):
    """System events for monitoring and diagnostics"""

    class EventType(models.TextChoices):
        SERVICE_START = 'SERVICE_START', 'Service Started'
        SERVICE_STOP = 'SERVICE_STOP', 'Service Stopped'
        WORKER_ONLINE = 'WORKER_ONLINE', 'Worker Online'
        WORKER_OFFLINE = 'WORKER_OFFLINE', 'Worker Offline'
        QUEUE_BACKLOG = 'QUEUE_BACKLOG', 'Queue Backlog'
        DISK_WARNING = 'DISK_WARNING', 'Disk Space Warning'
        MEMORY_WARNING = 'MEMORY_WARNING', 'Memory Warning'
        CONVERSION_SLOW = 'CONVERSION_SLOW', 'Slow Conversion'
        RETRY_EXHAUSTED = 'RETRY_EXHAUSTED', 'Retry Exhausted'

    id = models.BigAutoField(primary_key=True)
    event_type = models.CharField(max_length=30, choices=EventType.choices, db_index=True)
    message = models.TextField()
    details = models.JSONField(default=dict, blank=True)
    severity = models.CharField(max_length=10, default='INFO')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'monitoring_system_event'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.event_type}: {self.message[:80]}'
