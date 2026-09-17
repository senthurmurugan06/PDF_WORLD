"""
PDFWorld Users App - Admin
"""

from django.contrib import admin
from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'display_name', 'plan', 'created_at']
    search_fields = ['user__email', 'display_name']
    list_filter = ['plan']
    readonly_fields = ['created_at', 'updated_at']
