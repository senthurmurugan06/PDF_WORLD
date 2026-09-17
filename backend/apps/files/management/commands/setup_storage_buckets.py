"""
PDFWorld Files - Setup Storage Buckets Management Command

Creates private Supabase Storage buckets.
Idempotent - safe to run multiple times.

Usage:
    python manage.py setup_storage_buckets
"""

from django.core.management.base import BaseCommand
from apps.files.storage import SupabaseStorageService


class Command(BaseCommand):
    help = 'Create private Supabase Storage buckets for PDFWorld'

    def handle(self, *args, **options):
        self.stdout.write('Setting up storage buckets...')

        try:
            storage = SupabaseStorageService()
            storage.ensure_buckets_exist()
            self.stdout.write(self.style.SUCCESS('Storage buckets ready'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Bucket setup failed: {str(e)}'))
            raise
