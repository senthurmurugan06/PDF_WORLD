"""PDFWorld Disaster Recovery Admin"""

from django.contrib import admin

from .models import BackupRecord, ChecksumVerification, IncidentRecord, RecoveryDrill


@admin.register(BackupRecord)
class BackupRecordAdmin(admin.ModelAdmin):
    list_display = ['id', 'backup_type', 'status', 'size_bytes', 'encrypted', 'created_at']
    list_filter = ['backup_type', 'status', 'encrypted']
    readonly_fields = ['id', 'created_at', 'updated_at']
    ordering = ['-created_at']


@admin.register(RecoveryDrill)
class RecoveryDrillAdmin(admin.ModelAdmin):
    list_display = ['id', 'drill_type', 'status', 'duration_seconds', 'created_at']
    list_filter = ['drill_type', 'status']
    readonly_fields = ['id', 'created_at']
    ordering = ['-created_at']


@admin.register(IncidentRecord)
class IncidentRecordAdmin(admin.ModelAdmin):
    list_display = ['id', 'title', 'severity', 'status', 'detected_at']
    list_filter = ['severity', 'status']
    readonly_fields = ['id', 'detected_at']
    ordering = ['-detected_at']


@admin.register(ChecksumVerification)
class ChecksumVerificationAdmin(admin.ModelAdmin):
    list_display = ['id', 'verification_type', 'file_path', 'matches', 'created_at']
    list_filter = ['verification_type', 'matches']
    readonly_fields = ['id', 'created_at']
    ordering = ['-created_at']
