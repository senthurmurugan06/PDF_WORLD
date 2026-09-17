"""
PDFWorld Conversions App - Admin
"""

from django.contrib import admin
from .models import ConversionHistory


@admin.register(ConversionHistory)
class ConversionHistoryAdmin(admin.ModelAdmin):
    list_display = [
        'original_filename',
        'user',
        'status',
        'engine',
        'created_at',
    ]
    search_fields = ['original_filename', 'user__email', 'conversion_id']
    list_filter = ['status', 'engine', 'input_format']
    readonly_fields = ['created_at', 'conversion_id']
