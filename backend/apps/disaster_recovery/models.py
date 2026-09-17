"""
PDFWorld Disaster Recovery - Models

Backup records, recovery drills, and incident tracking.
"""

import uuid
from django.db import models


class BackupRecord(models.Model):
    """Track all backup operations"""

    class BackupType(models.TextChoices):
        DATABASE_FULL = 'database_full', 'Database Full'
        DATABASE_INCREMENTAL = 'database_incremental', 'Database Incremental'
        STORAGE = 'storage', 'Object Storage'
        CONFIGURATION = 'configuration', 'Configuration'
        REDIS = 'redis', 'Redis'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        RUNNING = 'running', 'Running'
        COMPLETED = 'completed', 'Completed'
        FAILED = 'failed', 'Failed'
        EXPIRED = 'expired', 'Expired'
        DELETED = 'deleted', 'Deleted'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    backup_type = models.CharField(max_length=30, choices=BackupType.choices, db_index=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)

    # Location
    storage_path = models.CharField(max_length=1000, blank=True, default='')
    storage_bucket = models.CharField(max_length=200, blank=True, default='')

    # Size and checksum
    size_bytes = models.BigIntegerField(default=0)
    checksum_sha256 = models.CharField(max_length=64, blank=True, default='')

    # Encryption
    encrypted = models.BooleanField(default=False)
    encryption_method = models.CharField(max_length=50, blank=True, default='')

    # Metadata
    database_size_bytes = models.BigIntegerField(null=True, blank=True)
    table_count = models.IntegerField(null=True, blank=True)
    row_counts = models.JSONField(default=dict, blank=True)
    file_count = models.IntegerField(null=True, blank=True)

    # Retention
    retention_days = models.IntegerField(default=30)
    expires_at = models.DateTimeField(null=True, blank=True)

    # Error tracking
    error_message = models.TextField(blank=True, default='')
    retry_count = models.IntegerField(default=0)

    # Timing
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.FloatField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dr_backup_records'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['backup_type', 'status']),
            models.Index(fields=['status', 'created_at']),
        ]

    def __str__(self):
        return f'{self.backup_type}: {self.status} ({self.created_at})'


class RecoveryDrill(models.Model):
    """Track recovery drill execution"""

    class DrillType(models.TextChoices):
        DATABASE_RESTORE = 'database_restore', 'Database Restore'
        STORAGE_RESTORE = 'storage_restore', 'Storage Restore'
        REDIS_RECOVERY = 'redis_recovery', 'Redis Recovery'
        WORKER_RECOVERY = 'worker_recovery', 'Worker Recovery'
        APPLICATION_RECOVERY = 'application_recovery', 'Application Recovery'
        FULL_ENVIRONMENT = 'full_environment', 'Full Environment Recovery'
        DATA_CORRUPTION = 'data_corruption', 'Data Corruption Recovery'
        ACCIDENTAL_DELETION = 'accidental_deletion', 'Accidental Deletion Recovery'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        RUNNING = 'running', 'Running'
        PASSED = 'passed', 'Passed'
        FAILED = 'failed', 'Failed'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    drill_type = models.CharField(max_length=30, choices=DrillType.choices, db_index=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    # Results
    actual_rto_seconds = models.FloatField(null=True, blank=True)
    actual_rpo_seconds = models.FloatField(null=True, blank=True)
    data_integrity_verified = models.BooleanField(default=False)
    checksums_match = models.BooleanField(default=False)

    # Backup used
    backup = models.ForeignKey(BackupRecord, on_delete=models.SET_NULL, null=True, blank=True)

    # Details
    steps_performed = models.JSONField(default=list, blank=True)
    verification_results = models.JSONField(default=dict, blank=True)
    error_message = models.TextField(blank=True, default='')
    notes = models.TextField(blank=True, default='')

    # Timing
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.FloatField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dr_recovery_drills'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.drill_type}: {self.status} ({self.created_at})'


class IncidentRecord(models.Model):
    """Track disaster recovery incidents"""

    class Severity(models.TextChoices):
        LOW = 'LOW', 'Low'
        MEDIUM = 'MEDIUM', 'Medium'
        HIGH = 'HIGH', 'High'
        CRITICAL = 'CRITICAL', 'Critical'

    class Status(models.TextChoices):
        DETECTED = 'DETECTED', 'Detected'
        MITIGATED = 'MITIGATED', 'Mitigated'
        RECOVERING = 'RECOVERING', 'Recovering'
        RESOLVED = 'RESOLVED', 'Resolved'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=500)
    severity = models.CharField(max_length=10, choices=Severity.choices, db_index=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DETECTED)

    # Affected components
    affected_components = models.JSONField(default=list, blank=True)

    # Impact
    users_affected = models.IntegerField(default=0)
    data_loss = models.BooleanField(default=False)
    downtime_seconds = models.FloatField(default=0)

    # Recovery
    recovery_steps = models.JSONField(default=list, blank=True)
    root_cause = models.TextField(blank=True, default='')
    resolution = models.TextField(blank=True, default='')

    # Timing
    detected_at = models.DateTimeField(auto_now_add=True)
    mitigated_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'dr_incident_records'
        ordering = ['-detected_at']

    def __str__(self):
        return f'{self.severity}: {self.title} ({self.status})'


class ChecksumVerification(models.Model):
    """Track file/checksum verifications"""

    class VerificationType(models.TextChoices):
        BACKUP_INTEGRITY = 'backup_integrity', 'Backup Integrity'
        RESTORE_INTEGRITY = 'restore_integrity', 'Restore Integrity'
        FILE_CORRUPTION = 'file_corruption', 'File Corruption Check'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    verification_type = models.CharField(max_length=30, choices=VerificationType.choices)
    file_path = models.CharField(max_length=1000)
    expected_checksum = models.CharField(max_length=64)
    actual_checksum = models.CharField(max_length=64, blank=True, default='')
    matches = models.BooleanField(default=False)
    file_size = models.BigIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'dr_checksum_verifications'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.verification_type}: {"PASS" if self.matches else "FAIL"} {self.file_path}'
