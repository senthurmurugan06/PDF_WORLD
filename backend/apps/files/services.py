"""
PDFWorld Files App - File Service

High-level file lifecycle management.
Integrates storage, validation, checksum, duplicate detection, and cleanup.
"""

import logging
from datetime import timedelta

from django.conf import settings
from django.db.models import Sum, Count, Q
from django.utils import timezone

from .models import StoredFile
from .storage import (
    SupabaseStorageService, StorageError, UploadError,
    InvalidFileError, FileNotFoundError as StorageFileNotFoundError,
    ExpiredFileError, PathTraversalError, MAX_FILE_SIZE,
)

logger = logging.getLogger(__name__)


class FileService:
    """High-level file operations"""

    def __init__(self):
        self.storage = SupabaseStorageService()

    def upload_input_file(self, user, conversion_id, filename, file_bytes, mime_type):
        """
        Validate, checksum, deduplicate, and upload an input file.
        Returns StoredFile instance.
        """
        # Validate file content
        is_valid, detected_type, error = SupabaseStorageService.validate_file(
            file_bytes, filename, mime_type
        )
        if not is_valid:
            raise InvalidFileError(error or 'Invalid file')

        # Calculate checksum
        checksum = SupabaseStorageService.calculate_checksum(file_bytes)

        # Duplicate detection (Task 11) - same user, same checksum, active file
        existing = StoredFile.objects.filter(
            user=user,
            checksum=checksum,
            status='active',
            file_role='input',
        ).first()

        if existing:
            logger.info(f'Duplicate file detected for user {user.id}: {checksum}')
            return existing

        # Build secure storage path
        storage_path = SupabaseStorageService.build_storage_path(
            user.id, conversion_id, filename, 'input'
        )

        # Upload to Supabase Storage
        path, file_size, upload_checksum = self.storage.upload_file(
            storage_path, file_bytes, mime_type, user_jwt=None
        )

        # Calculate expiration
        expiration_days = getattr(settings, 'FILE_EXPIRATION_DAYS', 30)
        expires_at = timezone.now() + timedelta(days=expiration_days)

        # Create StoredFile record
        file_type = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'unknown'
        stored_file = StoredFile.objects.create(
            user=user,
            original_filename=filename,
            storage_path=storage_path,
            file_type=file_type,
            mime_type=mime_type,
            file_size=file_size,
            checksum=checksum,
            file_role='input',
            expires_at=expires_at,
        )

        return stored_file

    def upload_output_file(self, user, conversion_id, filename, file_bytes, mime_type):
        """
        Upload output file (PDF) after conversion.
        Uses admin upload since user JWT may have expired during conversion.
        """
        storage_path = SupabaseStorageService.build_storage_path(
            user.id, conversion_id, filename, 'output'
        )

        # Use admin upload for output files
        path, file_size, checksum = self.storage.upload_file_admin(
            storage_path, file_bytes, mime_type, bucket='pdfworld-outputs'
        )

        expiration_days = getattr(settings, 'FILE_EXPIRATION_DAYS', 30)
        expires_at = timezone.now() + timedelta(days=expiration_days)

        file_type = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'pdf'

        stored_file = StoredFile.objects.create(
            user=user,
            original_filename=filename,
            storage_path=storage_path,
            file_type=file_type,
            mime_type=mime_type,
            file_size=file_size,
            checksum=checksum,
            file_role='output',
            expires_at=expires_at,
        )

        return stored_file

    def get_download_url(self, stored_file, user_jwt=None, expires_in=3600):
        """
        Get signed download URL for a file.
        Validates ownership, status, and expiration.
        """
        if stored_file.status == 'deleted':
            raise StorageError('FILE_DELETED', 'File has been deleted')

        if stored_file.is_expired:
            raise ExpiredFileError('File has expired')

        if stored_file.status != 'active':
            raise StorageError('FILE_UNAVAILABLE', 'File is not available')

        bucket = stored_file.bucket_name
        return self.storage.create_signed_url(
            stored_file.storage_path,
            bucket=bucket,
            expires_in=expires_in,
            user_jwt=user_jwt,
        )

    def delete_file(self, stored_file, delete_from_storage=True):
        """
        Soft-delete a file and optionally remove from storage.
        """
        if delete_from_storage:
            bucket = stored_file.bucket_name
            self.storage.delete_file_admin(stored_file.storage_path, bucket=bucket)

        stored_file.soft_delete()
        return True

    def cleanup_expired_files(self):
        """
        Remove expired files from storage and database.
        Idempotent - safe to run multiple times.
        """
        now = timezone.now()
        expired_files = StoredFile.objects.filter(
            status='active',
            expires_at__isnull=False,
            expires_at__lt=now,
        )

        cleaned = 0
        for stored_file in expired_files:
            try:
                bucket = stored_file.bucket_name
                self.storage.delete_file_admin(stored_file.storage_path, bucket=bucket)
                stored_file.status = 'expired'
                stored_file.deleted_at = now
                stored_file.save(update_fields=['status', 'deleted_at'])
                cleaned += 1
            except Exception as e:
                logger.error(f'Cleanup failed for {stored_file.id}: {str(e)}')

        logger.info(f'Cleaned up {cleaned} expired files')
        return cleaned

    def get_storage_usage(self, user):
        """
        Get storage usage stats for a user.
        Returns total_bytes, file_count, input_size, output_size, expiring_files.
        """
        active_files = StoredFile.objects.filter(user=user, status='active')

        stats = active_files.aggregate(
            total_bytes=Sum('file_size'),
            file_count=Count('id'),
        )

        input_stats = active_files.filter(file_role='input').aggregate(
            input_size=Sum('file_size'),
            input_count=Count('id'),
        )

        output_stats = active_files.filter(file_role='output').aggregate(
            output_size=Sum('file_size'),
            output_count=Count('id'),
        )

        # Files expiring within 7 days
        seven_days = timezone.now() + timedelta(days=7)
        expiring = active_files.filter(
            expires_at__isnull=False,
            expires_at__lt=seven_days,
        ).count()

        return {
            'total_bytes': stats['total_bytes'] or 0,
            'file_count': stats['file_count'] or 0,
            'input_size': input_stats['input_size'] or 0,
            'input_count': input_stats['input_count'] or 0,
            'output_size': output_stats['output_size'] or 0,
            'output_count': output_stats['output_count'] or 0,
            'expiring_files': expiring,
        }
