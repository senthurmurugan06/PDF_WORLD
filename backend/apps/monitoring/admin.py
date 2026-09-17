"""
PDFWorld Monitoring - Admin
"""

from django.contrib import admin
from .models import AuditLog, AlertRecord, SystemEvent


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ['id', 'action_type', 'actor', 'target_type', 'target_id', 'result', 'created_at']
    list_filter = ['action_type', 'result', 'created_at']
    search_fields = ['actor__username', 'target_id', 'description']
    readonly_fields = ['created_at']


@admin.register(AlertRecord)
class AlertRecordAdmin(admin.ModelAdmin):
    list_display = ['id', 'alert_type', 'severity', 'resolved', 'created_at']
    list_filter = ['alert_type', 'severity', 'resolved']
    readonly_fields = ['created_at', 'resolved_at']


@admin.register(SystemEvent)
class SystemEventAdmin(admin.ModelAdmin):
    list_display = ['id', 'event_type', 'severity', 'created_at']
    list_filter = ['event_type', 'severity']
    readonly_fields = ['created_at']
