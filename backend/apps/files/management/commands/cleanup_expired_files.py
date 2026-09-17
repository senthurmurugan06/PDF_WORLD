"""
PDFWorld Files - Cleanup Expired Files Management Command

Removes expired files from Supabase Storage and updates database.
Idempotent - safe to run multiple times.

Usage:
    python manage.py cleanup_expired_files
"""

import logging
from django.core.management.base import BaseCommand
from apps.files.services import FileService

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Clean up expired files from Supabase Storage and database'

    def handle(self, *args, **options):
        self.stdout.write('Cleaning up expired files...')

        try:
            file_service = FileService()
            cleaned = file_service.cleanup_expired_files()
            self.stdout.write(self.style.SUCCESS(f'Cleaned up {cleaned} expired files'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Cleanup failed: {str(e)}'))
            raise
