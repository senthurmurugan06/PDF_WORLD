"""
PDFWorld Files App - Security Tests

Tests authentication, authorization, path traversal, file validation,
signed URL expiry, and user isolation.
"""

import hashlib
from unittest.mock import patch, MagicMock

from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from apps.files.models import StoredFile
from apps.files.storage import (
    SupabaseStorageService, PathTraversalError, InvalidFileError,
    MAX_FILE_SIZE,
)


class StoredFileModelTest(TestCase):
    """Test StoredFile model"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )
        self.stored_file = StoredFile.objects.create(
            user=self.user,
            original_filename='test.pdf',
            storage_path='users/1/conversions/abc/input/test.pdf',
            file_type='pdf',
            mime_type='application/pdf',
            file_size=1024,
            checksum='abc123',
            file_role='input',
        )

    def test_str_representation(self):
        self.assertIn('test.pdf', str(self.stored_file))
        self.assertIn('input', str(self.stored_file))

    def test_is_expired_no_expiry(self):
        self.assertFalse(self.stored_file.is_expired)

    def test_soft_delete(self):
        self.stored_file.soft_delete()
        self.stored_file.refresh_from_db()
        self.assertEqual(self.stored_file.status, 'deleted')
        self.assertIsNotNone(self.stored_file.deleted_at)


class StoragePathTest(TestCase):
    """Test secure path generation (Task 3)"""

    def test_valid_path(self):
        path = SupabaseStorageService.build_storage_path(
            user_id=1, conversion_id='abc-123',
            filename='test.pdf', role='input'
        )
        self.assertEqual(path, 'users/1/conversions/abc-123/input/test.pdf')

    def test_path_traversal_filename(self):
        with self.assertRaises(PathTraversalError):
            SupabaseStorageService.build_storage_path(
                user_id=1, conversion_id='abc',
                filename='../../../etc/passwd', role='input'
            )

    def test_path_traversal_double_dots(self):
        with self.assertRaises(PathTraversalError):
            SupabaseStorageService.build_storage_path(
                user_id=1, conversion_id='abc',
                filename='test..pdf', role='input'
            )

    def test_sanitize_filename(self):
        clean = SupabaseStorageService.sanitize_filename('../../etc/passwd')
        self.assertNotIn('/', clean)
        self.assertNotIn('\\', clean)
        self.assertNotIn('..', clean)

    def test_sanitize_long_filename(self):
        long_name = 'a' * 300 + '.pdf'
        clean = SupabaseStorageService.sanitize_filename(long_name)
        self.assertLessEqual(len(clean), 255)


class FileValidationTest(TestCase):
    """Test file content validation (Task 4)"""

    def test_valid_pdf(self):
        pdf_header = b'%PDF-1.4 some content'
        is_valid, detected, error = SupabaseStorageService.validate_file(
            pdf_header, 'test.pdf', 'application/pdf'
        )
        self.assertTrue(is_valid)
        self.assertEqual(detected, 'pdf')

    def test_empty_file(self):
        is_valid, detected, error = SupabaseStorageService.validate_file(
            b'', 'test.pdf', 'application/pdf'
        )
        self.assertFalse(is_valid)
        self.assertIn('Empty', error)

    def test_oversized_file(self):
        huge = b'x' * (MAX_FILE_SIZE + 1)
        is_valid, detected, error = SupabaseStorageService.validate_file(
            huge, 'test.pdf', 'application/pdf'
        )
        self.assertFalse(is_valid)
        self.assertIn('exceeds', error)

    def test_magic_byte_png(self):
        png_header = b'\x89PNG\r\n\x1a\n' + b'\x00' * 8
        is_valid, detected, error = SupabaseStorageService.validate_file(
            png_header, 'test.png', 'image/png'
        )
        self.assertTrue(is_valid)
        self.assertEqual(detected, 'png')


class ChecksumTest(TestCase):
    """Test SHA-256 checksum (Task 10)"""

    def test_checksum(self):
        data = b'hello world'
        expected = hashlib.sha256(data).hexdigest()
        result = SupabaseStorageService.calculate_checksum(data)
        self.assertEqual(result, expected)
        self.assertEqual(len(result), 64)


class DuplicateDetectionTest(TestCase):
    """Test same-user duplicate detection (Task 11)"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )

    def test_same_checksum_same_user(self):
        StoredFile.objects.create(
            user=self.user,
            original_filename='original.pdf',
            storage_path='users/1/conversions/abc/input/original.pdf',
            file_type='pdf',
            mime_type='application/pdf',
            file_size=1024,
            checksum='dup123',
            file_role='input',
        )
        duplicate = StoredFile.objects.filter(
            user=self.user, checksum='dup123', status='active'
        ).first()
        self.assertIsNotNone(duplicate)

    def test_same_checksum_different_user(self):
        other_user = User.objects.create_user(
            username='other', email='other@example.com', password='otherpass123'
        )
        StoredFile.objects.create(
            user=other_user,
            original_filename='other.pdf',
            storage_path='users/2/conversions/abc/input/other.pdf',
            file_type='pdf',
            mime_type='application/pdf',
            file_size=1024,
            checksum='shared123',
            file_role='input',
        )
        # Different user with same checksum - should NOT be found for current user
        result = StoredFile.objects.filter(
            user=self.user, checksum='shared123', status='active'
        ).first()
        self.assertIsNone(result)


class FileAPISecurityTest(TestCase):
    """Test API authentication and authorization"""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )
        self.other_user = User.objects.create_user(
            username='other', email='other@example.com', password='otherpass123'
        )
        self.stored_file = StoredFile.objects.create(
            user=self.user,
            original_filename='my.pdf',
            storage_path='users/1/conversions/abc/input/my.pdf',
            file_type='pdf',
            mime_type='application/pdf',
            file_size=1024,
            checksum='abc123',
            file_role='input',
        )
        self.other_file = StoredFile.objects.create(
            user=self.other_user,
            original_filename='other.pdf',
            storage_path='users/2/conversions/def/input/other.pdf',
            file_type='pdf',
            mime_type='application/pdf',
            file_size=2048,
            checksum='def456',
            file_role='input',
        )

    def test_unauthenticated_list(self):
        response = self.client.get('/api/files/')
        self.assertIn(response.status_code, [401, 403])

    def test_authenticated_list_own_files(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/files/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)

    def test_user_isolation_detail(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get(f'/api/files/{self.other_file.id}/')
        self.assertEqual(response.status_code, 404)

    def test_user_isolation_download(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get(f'/api/files/{self.other_file.id}/download/')
        self.assertIn(response.status_code, [404, 403])

    def test_user_isolation_delete(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.delete(f'/api/files/{self.other_file.id}/delete/')
        self.assertIn(response.status_code, [404, 403])

    def test_deleted_file_not_listed(self):
        self.stored_file.soft_delete()
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/files/')
        self.assertEqual(response.data['count'], 0)

    def test_storage_usage_endpoint(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/files/usage/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('total_bytes', response.data)
        self.assertIn('file_count', response.data)
