"""
PDFWorld Files App - Supabase Storage Service

Handles all interactions with Supabase Storage API.
Uses user JWT for authenticated operations, service role for admin tasks.
"""

import hashlib
import logging
import mimetypes
import os
import re
from urllib.parse import quote

import requests
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)

# Allowed MIME types for conversion inputs
ALLOWED_INPUT_MIMES = {
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.ms-excel': 'xls',
    'application/msword': 'doc',
    'application/vnd.ms-powerpoint': 'ppt',
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'text/html': 'html',
    'text/csv': 'csv',
    'text/plain': 'txt',
    'application/rtf': 'rtf',
}

# Magic bytes for validation
MAGIC_BYTES = {
    b'%PDF': 'pdf',
    b'PK': None,  # ZIP-based (docx, pptx, xlsx) - further inspection needed
    b'\xd0\xcf\x11\xe0': 'xls',  # OLE2 format
    b'\x89PNG': 'png',
    b'\xff\xd8\xff': 'jpg',
    b'<html': 'html',
    b'<?xml': 'html',  # Could be HTML
}

# Max file size (100MB)
MAX_FILE_SIZE = 100 * 1024 * 1024


class StorageError(Exception):
    """Base storage error"""
    code = 'STORAGE_ERROR'
    message = 'Storage operation failed'


class UploadError(StorageError):
    code = 'UPLOAD_FAILED'
    message = 'Failed to upload file'


class DownloadError(StorageError):
    code = 'DOWNLOAD_FAILED'
    message = 'Failed to download file'


class FileNotFoundError(StorageError):
    code = 'FILE_NOT_FOUND'
    message = 'File not found in storage'


class ExpiredFileError(StorageError):
    code = 'FILE_EXPIRED'
    message = 'File has expired'


class InvalidFileError(StorageError):
    code = 'INVALID_FILE'
    message = 'File validation failed'


class PathTraversalError(StorageError):
    code = 'PATH_TRAVERSAL'
    message = 'Invalid characters in path'


class SupabaseStorageService:
    """
    Service for Supabase Storage operations.

    Uses user JWT for authenticated file operations.
    Uses service role key for admin operations (bucket management, cleanup).
    """

    def __init__(self):
        self.base_url = settings.SUPABASE_URL
        self.anon_key = settings.SUPABASE_ANON_KEY
        self.service_role_key = getattr(settings, 'SUPABASE_SERVICE_ROLE_KEY', '')

    def _get_headers(self, user_jwt=None, content_type=None):
        """Get authorization headers for API calls"""
        headers = {
            'apikey': self.anon_key,
        }
        if user_jwt:
            headers['Authorization'] = f'Bearer {user_jwt}'
        elif self.service_role_key:
            headers['Authorization'] = f'Bearer {self.service_role_key}'
        if content_type:
            headers['Content-Type'] = content_type
        return headers

    def _get_admin_headers(self, content_type=None):
        """Get headers for admin operations (bucket management, cleanup)"""
        if not self.service_role_key:
            raise StorageError('Service role key not configured')
        return self._get_headers(user_jwt=None, content_type=content_type)

    # ---------------------------------------------------------------
    # Path generation (Task 3)
    # ---------------------------------------------------------------

    @staticmethod
    def sanitize_filename(filename):
        """Remove path traversal and dangerous characters from filename"""
        # Strip directory components
        filename = os.path.basename(filename)
        # Remove null bytes
        filename = filename.replace('\x00', '')
        # Replace dangerous characters
        filename = re.sub(r'[^\w\s.\-]', '_', filename)
        # Collapse multiple dots/underscores
        filename = re.sub(r'\.{2,}', '.', filename)
        filename = re.sub(r'_{2,}', '_', filename)
        # Trim length
        if len(filename) > 255:
            name, ext = os.path.splitext(filename)
            filename = name[:255 - len(ext)] + ext
        return filename.strip('._ ')

    @staticmethod
    def build_storage_path(user_id, conversion_id, filename, role):
        """
        Build secure storage path.
        users/{user_id}/conversions/{conversion_id}/input/{filename}
        users/{user_id}/conversions/{conversion_id}/output/{filename}
        """
        # Validate segments BEFORE sanitization
        for segment in [str(user_id), str(conversion_id), filename]:
            if '..' in segment or '/' in segment or '\\' in segment:
                raise PathTraversalError(f'Path traversal detected: {segment}')
        safe_filename = SupabaseStorageService.sanitize_filename(filename)
        return f'users/{user_id}/conversions/{conversion_id}/{role}/{safe_filename}'

    # ---------------------------------------------------------------
    # Validation (Task 4)
    # ---------------------------------------------------------------

    @staticmethod
    def validate_file(file_bytes, filename, mime_type):
        """
        Validate file content matches declared type.
        Returns (is_valid, detected_type, error_message)
        """
        if not file_bytes or len(file_bytes) == 0:
            return False, None, 'Empty file'

        if len(file_bytes) > MAX_FILE_SIZE:
            return False, None, f'File exceeds maximum size of {MAX_FILE_SIZE // (1024*1024)}MB'

        # Read magic bytes
        header = file_bytes[:16]

        # Check magic bytes against known types
        detected = None
        for magic, ftype in MAGIC_BYTES.items():
            if header.startswith(magic):
                detected = ftype
                break

        # For ZIP-based formats (docx, pptx, xlsx), check ZIP signature
        if header.startswith(b'PK'):
            # Check for specific ZIP contents
            if b'word/' in file_bytes[:1024]:
                detected = 'docx'
            elif b'ppt/' in file_bytes[:1024]:
                detected = 'pptx'
            elif b'xl/' in file_bytes[:1024]:
                detected = 'xlsx'
            else:
                detected = 'zip'

        # Verify MIME type consistency
        declared_ext = os.path.splitext(filename)[1].lower().lstrip('.')
        mime_to_ext = {v: k for k, v in ALLOWED_INPUT_MIMES.items()}
        expected_ext = mime_to_ext.get(mime_type)

        if expected_ext and detected and detected != expected_ext:
            # MIME says one thing, content says another - trust content
            logger.warning(
                f'MIME mismatch: declared={mime_type}, detected={detected}, file={filename}'
            )

        if detected not in ALLOWED_INPUT_MIMES.values() and detected is not None:
            return False, detected, f'Unsupported file type: {detected}'

        return True, detected, None

    @staticmethod
    def calculate_checksum(data):
        """Calculate SHA-256 hex digest of data"""
        return hashlib.sha256(data).hexdigest()

    # ---------------------------------------------------------------
    # Upload (Tasks 1, 5)
    # ---------------------------------------------------------------

    def upload_file(self, storage_path, file_bytes, mime_type, user_jwt):
        """
        Upload file to Supabase Storage.
        Returns (storage_path, file_size, checksum)
        """
        url = f'{self.base_url}/storage/v1/object/pdfworld-inputs/{storage_path}'

        # Detect if this is an output bucket path
        if '/output/' in storage_path:
            url = f'{self.base_url}/storage/v1/object/pdfworld-outputs/{storage_path}'

        headers = self._get_headers(user_jwt=user_jwt, content_type=mime_type)
        headers['x-upsert'] = 'true'

        try:
            response = requests.put(url, data=file_bytes, headers=headers, timeout=120)

            if response.status_code not in (200, 201):
                error_msg = response.text[:500]
                logger.error(f'Upload failed ({response.status_code}): {error_msg}')
                raise UploadError(f'Upload failed: {response.status_code}')

            checksum = self.calculate_checksum(file_bytes)
            return storage_path, len(file_bytes), checksum

        except requests.RequestException as e:
            logger.error(f'Upload request failed: {str(e)}')
            raise UploadError(f'Upload request failed: {str(e)}')

    def upload_file_admin(self, storage_path, file_bytes, mime_type, bucket='pdfworld-outputs'):
        """
        Upload file using service role key (admin).
        Used for output uploads where user JWT may have expired.
        """
        url = f'{self.base_url}/storage/v1/object/{bucket}/{storage_path}'
        headers = self._get_admin_headers(content_type=mime_type)
        headers['x-upsert'] = 'true'

        try:
            response = requests.put(url, data=file_bytes, headers=headers, timeout=120)

            if response.status_code not in (200, 201):
                error_msg = response.text[:500]
                logger.error(f'Admin upload failed ({response.status_code}): {error_msg}')
                raise UploadError(f'Admin upload failed: {response.status_code}')

            checksum = self.calculate_checksum(file_bytes)
            return storage_path, len(file_bytes), checksum

        except requests.RequestException as e:
            logger.error(f'Admin upload request failed: {str(e)}')
            raise UploadError(f'Admin upload request failed: {str(e)}')

    # ---------------------------------------------------------------
    # Signed URLs (Task 8)
    # ---------------------------------------------------------------

    def create_signed_url(self, storage_path, bucket='pdfworld-outputs', expires_in=3600, user_jwt=None):
        """
        Create a signed URL for file download.
        URLs expire after expires_in seconds (default: 1 hour).
        """
        url = f'{self.base_url}/storage/v1/object/sign/{bucket}/{storage_path}'
        headers = self._get_headers(user_jwt=user_jwt)
        headers['Content-Type'] = 'application/json'

        payload = {'expiresIn': expires_in}

        try:
            response = requests.post(url, json=payload, headers=headers, timeout=30)

            if response.status_code != 200:
                logger.error(f'Signed URL failed ({response.status_code}): {response.text[:200]}')
                raise StorageError(f'Failed to create signed URL: {response.status_code}')

            data = response.json()
            signed_path = data.get('signedURL', '')

            # Construct full URL
            full_url = f'{self.base_url}{signed_path}'
            return full_url

        except requests.RequestException as e:
            logger.error(f'Signed URL request failed: {str(e)}')
            raise StorageError(f'Signed URL request failed: {str(e)}')

    def create_signed_url_admin(self, storage_path, bucket='pdfworld-outputs', expires_in=3600):
        """Create signed URL using service role (admin)"""
        url = f'{self.base_url}/storage/v1/object/sign/{bucket}/{storage_path}'
        headers = self._get_admin_headers()
        headers['Content-Type'] = 'application/json'

        payload = {'expiresIn': expires_in}

        try:
            response = requests.post(url, json=payload, headers=headers, timeout=30)

            if response.status_code != 200:
                logger.error(f'Admin signed URL failed ({response.status_code}): {response.text[:200]}')
                raise StorageError(f'Failed to create signed URL: {response.status_code}')

            data = response.json()
            signed_path = data.get('signedURL', '')
            full_url = f'{self.base_url}{signed_path}'
            return full_url

        except requests.RequestException as e:
            logger.error(f'Admin signed URL request failed: {str(e)}')
            raise StorageError(f'Admin signed URL request failed: {str(e)}')

    # ---------------------------------------------------------------
    # Download
    # ---------------------------------------------------------------

    def download_file(self, storage_path, bucket='pdfworld-inputs', user_jwt=None):
        """Download file from storage"""
        url = f'{self.base_url}/storage/v1/object/{bucket}/{storage_path}'
        headers = self._get_headers(user_jwt=user_jwt)

        try:
            response = requests.get(url, headers=headers, timeout=120)

            if response.status_code == 404:
                raise FileNotFoundError(f'File not found: {storage_path}')
            elif response.status_code != 200:
                raise DownloadError(f'Download failed: {response.status_code}')

            return response.content

        except requests.RequestException as e:
            raise DownloadError(f'Download request failed: {str(e)}')

    # ---------------------------------------------------------------
    # Delete
    # ---------------------------------------------------------------

    def delete_file(self, storage_path, bucket='pdfworld-inputs', user_jwt=None):
        """Delete file from storage"""
        url = f'{self.base_url}/storage/v1/object/{bucket}/{storage_path}'
        headers = self._get_headers(user_jwt=user_jwt)

        try:
            response = requests.delete(url, headers=headers, timeout=30)

            if response.status_code not in (200, 204, 404):
                logger.warning(f'Delete returned {response.status_code}: {response.text[:200]}')
                # Don't raise on delete failures - file may already be gone

            return True

        except requests.RequestException as e:
            logger.warning(f'Delete request failed: {str(e)}')
            return False

    def delete_file_admin(self, storage_path, bucket='pdfworld-inputs'):
        """Delete file using service role"""
        url = f'{self.base_url}/storage/v1/object/{bucket}/{storage_path}'
        headers = self._get_admin_headers()

        try:
            response = requests.delete(url, headers=headers, timeout=30)
            return response.status_code in (200, 204, 404)
        except requests.RequestException as e:
            logger.warning(f'Admin delete failed: {str(e)}')
            return False

    # ---------------------------------------------------------------
    # Bucket management (Task 2)
    # ---------------------------------------------------------------

    def ensure_buckets_exist(self):
        """Create storage buckets if they don't exist"""
        url = f'{self.base_url}/storage/v1/bucket'
        headers = self._get_admin_headers(content_type='application/json')

        for bucket_name in ['pdfworld-inputs', 'pdfworld-outputs']:
            payload = {
                'id': bucket_name,
                'name': bucket_name,
                'public': False,
                'allowed_mime_types': list(ALLOWED_INPUT_MIMES.keys()),
            }

            try:
                response = requests.post(url, json=payload, headers=headers, timeout=30)
                if response.status_code in (200, 201, 409):  # 409 = already exists
                    logger.info(f'Bucket {bucket_name}: ready')
                else:
                    logger.error(f'Bucket {bucket_name} creation failed: {response.text[:200]}')
            except requests.RequestException as e:
                logger.error(f'Bucket {bucket_name} check failed: {str(e)}')

    def set_bucket_private(self, bucket_name):
        """Ensure bucket is private"""
        url = f'{self.base_url}/storage/v1/bucket/{bucket_name}'
        headers = self._get_admin_headers(content_type='application/json')
        payload = {'public': False}

        try:
            response = requests.update(url, json=payload, headers=headers, timeout=30)
            return response.status_code in (200, 204)
        except requests.RequestException:
            return False
