"""
PDFWorld Authentication App - Models
"""

from django.db import models
from django.contrib.auth.models import User


class SupabaseUserMapping(models.Model):
    """Maps Supabase user IDs to Django users"""
    
    supabase_user_id = models.CharField(max_length=255, unique=True, db_index=True)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='supabase_mapping')
    email = models.EmailField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'auth_supabase_user_mapping'
        verbose_name = 'Supabase User Mapping'
        verbose_name_plural = 'Supabase User Mappings'
    
    def __str__(self):
        return f"{self.email} ({self.supabase_user_id[:8]}...)"
