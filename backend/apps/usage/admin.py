"""
PDFWorld Usage App - Admin Configuration

Admin interface for modifying plan limits without code changes.
"""

from django.contrib import admin
from .models import UserUsage, UsageLimit, UsageRecord


@admin.register(UsageLimit)
class UsageLimitAdmin(admin.ModelAdmin):
    list_display = [
        'plan', 'max_daily_conversions', 'max_monthly_conversions',
        'max_file_size_bytes', 'max_storage_bytes', 'max_concurrent_jobs',
        'requests_per_minute', 'enabled',
    ]
    list_filter = ['plan', 'enabled']
    readonly_fields = ['plan']

    fieldsets = (
        ('Plan', {
            'fields': ('plan', 'enabled'),
        }),
        ('Conversion Limits', {
            'fields': (
                'max_daily_conversions', 'max_monthly_conversions',
                'max_file_size_bytes', 'max_storage_bytes', 'max_concurrent_jobs',
            ),
        }),
        ('Rate Limits (per minute)', {
            'fields': (
                'requests_per_minute', 'conversion_requests_per_minute',
                'upload_requests_per_minute',
            ),
        }),
        ('Features', {
            'fields': (
                'has_ocr', 'has_batch_processing', 'has_api_access',
                'allowed_formats',
            ),
        }),
    )


@admin.register(UserUsage)
class UserUsageAdmin(admin.ModelAdmin):
    list_display = [
        'user', 'date', 'conversions_count', 'successful_conversions',
        'failed_conversions', 'pages_processed',
    ]
    list_filter = ['date']
    search_fields = ['user__email']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(UsageRecord)
class UsageRecordAdmin(admin.ModelAdmin):
    list_display = [
        'user', 'date', 'conversions', 'successful_conversions',
        'failed_conversions', 'api_requests', 'bytes_uploaded',
    ]
    list_filter = ['date']
    search_fields = ['user__email']
    readonly_fields = ['created_at', 'updated_at']
