"""
PDFWorld Authentication App - Admin
"""

from django.contrib import admin
from .models import SupabaseUserMapping


@admin.register(SupabaseUserMapping)
class SupabaseUserMappingAdmin(admin.ModelAdmin):
    list_display = ['email', 'supabase_user_id', 'created_at']
    search_fields = ['email', 'supabase_user_id']
    readonly_fields = ['created_at', 'updated_at']
