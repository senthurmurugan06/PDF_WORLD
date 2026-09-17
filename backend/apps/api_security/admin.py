"""PDFWorld API Security Admin"""

from django.contrib import admin
from .models import AbuseBlock, IdempotencyKey, SecurityEvent


@admin.register(SecurityEvent)
class SecurityEventAdmin(admin.ModelAdmin):
    list_display = ['id', 'event_type', 'severity', 'user', 'ip_address', 'endpoint', 'result', 'created_at']
    list_filter = ['event_type', 'severity', 'result']
    readonly_fields = ['id', 'created_at']
    ordering = ['-created_at']
    search_fields = ['ip_address', 'endpoint', 'correlation_id']


@admin.register(AbuseBlock)
class AbuseBlockAdmin(admin.ModelAdmin):
    list_display = ['id', 'block_type', 'reason', 'ip_address', 'user', 'is_active', 'expires_at', 'created_at']
    list_filter = ['block_type', 'reason', 'is_active', 'permanent']
    readonly_fields = ['id', 'created_at', 'updated_at']
    ordering = ['-created_at']


@admin.register(IdempotencyKey)
class IdempotencyKeyAdmin(admin.ModelAdmin):
    list_display = ['id', 'key', 'user', 'operation_type', 'status', 'expires_at', 'created_at']
    list_filter = ['status', 'operation_type']
    readonly_fields = ['id', 'created_at']
    ordering = ['-created_at']
