"""
PDFWorld Jobs App - Admin

Admin configuration for job management.
"""

from django.contrib import admin
from .models import Job, JobAuditLog


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'user', 'job_type', 'status', 'progress',
        'original_filename', 'created_at', 'completed_at',
    ]
    list_filter = ['status', 'job_type', 'created_at']
    search_fields = ['id', 'original_filename', 'user__username']
    readonly_fields = [
        'id', 'celery_task_id', 'created_at', 'started_at',
        'completed_at', 'quality_score', 'page_count', 'conversion_time_ms',
    ]


@admin.register(JobAuditLog)
class JobAuditLogAdmin(admin.ModelAdmin):
    list_display = ['id', 'job', 'from_status', 'to_status', 'created_at']
    list_filter = ['to_status', 'created_at']
    search_fields = ['job__id']
    readonly_fields = ['created_at']
