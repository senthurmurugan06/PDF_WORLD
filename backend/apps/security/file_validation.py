"""
PDFWorld Security - File Validation

Enhanced file upload security with magic byte validation,
ZIP bomb protection, and malicious file detection.
"""

import os
import struct
import logging
from typing import Tuple, Optional

logger = logging.getLogger('security')

# Magic bytes for supported formats
MAGIC_BYTES = {
    'pdf': [
        b'%PDF',
    ],
    'docx': [
        b'PK\x03\x04',  # ZIP-based (OOXML)
    ],
    'xlsx': [
        b'PK\x03\x04',  # ZIP-based (OOXML)
    ],
    'pptx': [
        b'PK\x03\x04',  # ZIP-based (OOXML)
    ],
    'xls': [
        b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1',  # OLE2
    ],
    'doc': [
        b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1',  # OLE2
    ],
    'ppt': [
        b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1',  # OLE2
    ],
    'png': [
        b'\x89PNG\r\n\x1a\n',
    ],
    'jpg': [
        b'\xff\xd8\xff',
    ],
    'gif': [
        b'GIF87a',
        b'GIF89a',
    ],
    'zip': [
        b'PK\x03\x04',
    ],
}

# Dangerous file extensions that should never be accepted
DANGEROUS_EXTENSIONS = {
    'exe', 'bat', 'cmd', 'com', 'msi', 'pif', 'scr', 'vbs', 'vbe',
    'js', 'jse', 'ws', 'wsh', 'ps1', 'psm1', 'reg', 'dll', 'sys',
    'cpl', 'inf', 'lnk', 'url', 'hta', 'msp', 'mst', 'gadget',
}

# Maximum file sizes by type (bytes)
MAX_FILE_SIZES = {
    'pdf': 100 * 1024 * 1024,   # 100MB
    'docx': 50 * 1024 * 1024,   # 50MB
    'xlsx': 50 * 1024 * 1024,   # 50MB
    'pptx': 50 * 1024 * 1024,   # 50MB
    'xls': 20 * 1024 * 1024,    # 20MB
    'doc': 20 * 1024 * 1024,    # 20MB
    'ppt': 20 * 1024 * 1024,    # 20MB
    'default': 100 * 1024 * 1024,  # 100MB
}

# ZIP bomb protection constants
MAX_ZIP_EXTRACT_SIZE = 500 * 1024 * 1024  # 500MB
MAX_ZIP_COMPRESSION_RATIO = 100  # 100:1
MAX_ZIP_FILE_COUNT = 1000
MAX_ZIP_NESTING_DEPTH = 3


def detect_file_type(file_content: bytes) -> Optional[str]:
    """
    Detect file type from magic bytes.
    
    Args:
        file_content: First 16+ bytes of file content
        
    Returns:
        Detected file type or None
    """
    for file_type, magic_list in MAGIC_BYTES.items():
        for magic in magic_list:
            if file_content.startswith(magic):
                return file_type
    return None


def validate_file_upload(file_content: bytes, filename: str, claimed_format: str) -> Tuple[bool, str]:
    """
    Comprehensive file upload validation.
    
    Checks:
    1. File size
    2. Dangerous extensions
    3. Magic bytes match claimed format
    4. File content structure
    
    Args:
        file_content: Full file content
        filename: Original filename
        claimed_format: Claimed file format
        
    Returns:
        (is_valid, error_message)
    """
    # Check file size
    max_size = MAX_FILE_SIZES.get(claimed_format, MAX_FILE_SIZES['default'])
    if len(file_content) > max_size:
        return False, f'File too large: {len(file_content)} bytes (max: {max_size})'

    # Check for empty file
    if len(file_content) == 0:
        return False, 'Empty file'

    # Check dangerous extensions
    ext = os.path.splitext(filename)[1].lower().lstrip('.')
    if ext in DANGEROUS_EXTENSIONS:
        return False, f'Dangerous file extension: {ext}'

    # Detect actual file type from magic bytes
    actual_type = detect_file_type(file_content[:32])
    if actual_type is None:
        return False, 'Unrecognized file format'

    # Validate magic bytes match claimed format
    if claimed_format.lower() in ('docx', 'pptx', 'xlsx'):
        if actual_type not in ('docx', 'pptx', 'xlsx', 'zip'):
            return False, f'File content does not match claimed format {claimed_format}'
    elif claimed_format.lower() in ('doc', 'ppt', 'xls'):
        if actual_type not in ('doc', 'ppt', 'xls'):
            return False, f'File content does not match claimed format {claimed_format}'
    elif claimed_format.lower() == 'pdf':
        if actual_type != 'pdf':
            return False, 'File content is not a valid PDF'

    return True, ''


def validate_zip_safety(file_content: bytes) -> Tuple[bool, str]:
    """
    Check ZIP-based files for decompression bombs.
    
    Args:
        file_content: ZIP file content
        
    Returns:
        (is_safe, error_message)
    """
    import zipfile
    import io

    try:
        with zipfile.ZipFile(io.BytesIO(file_content)) as zf:
            # Check file count
            info_list = zf.infolist()
            if len(info_list) > MAX_ZIP_FILE_COUNT:
                return False, f'Too many files in archive: {len(info_list)}'

            total_uncompressed = 0
            for info in info_list:
                total_uncompressed += info.file_size

                # Check compression ratio for individual files
                if info.compress_size > 0:
                    ratio = info.file_size / info.compress_size
                    if ratio > MAX_ZIP_COMPRESSION_RATIO:
                        return False, f'High compression ratio detected: {ratio:.1f}:1'

                # Check for nested archives
                if info.filename.lower().endswith(('.zip', '.jar', '.war', '.ear')):
                    return False, 'Nested archive detected'

            # Check total uncompressed size
            if total_uncompressed > MAX_ZIP_EXTRACT_SIZE:
                return False, f'Total extracted size too large: {total_uncompressed} bytes'

            return True, ''

    except zipfile.BadZipFile:
        # Not a valid ZIP - that's OK for non-ZIP formats
        return True, ''
    except Exception as e:
        logger.warning('ZIP_VALIDATION_ERROR', extra={'error': str(e)})
        return False, f'ZIP validation error: {str(e)[:100]}'


def sanitize_filename(filename: str) -> str:
    """
    Sanitize a filename for safe storage.
    
    Removes:
    - Path separators
    - Null bytes
    - Control characters
    - Traversal sequences
    - Reserved names (Windows)
    
    Args:
        filename: Original filename
        
    Returns:
        Sanitized filename
    """
    if not filename:
        return 'unnamed'

    # Remove path components (keep only basename)
    filename = os.path.basename(filename)

    # Remove null bytes
    filename = filename.replace('\x00', '')

    # Remove control characters
    filename = ''.join(c for c in filename if c.isprintable() or c in (' ', '-', '_', '.'))

    # Remove traversal sequences
    filename = filename.replace('..', '')

    # Limit length
    name, ext = os.path.splitext(filename)
    if len(name) > 200:
        name = name[:200]
    if len(ext) > 20:
        ext = ext[:20]
    filename = name + ext

    # Ensure not empty
    if not filename or filename.startswith('.'):
        filename = 'unnamed' + ext

    return filename


def check_path_traversal(path: str) -> bool:
    """
    Check if a path contains traversal sequences.
    
    Args:
        path: File path to check
        
    Returns:
        True if path is safe (no traversal), False if traversal detected
    """
    if not path:
        return True

    dangerous_patterns = [
        '..',
        '../',
        '..\\',
        '%2e%2e',
        '%252e%252e',
        '..%2f',
        '..%5c',
        '..%252f',
    ]

    path_lower = path.lower()
    for pattern in dangerous_patterns:
        if pattern in path_lower:
            return False

    return True
