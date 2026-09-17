"""
Path and input sanitization utilities.
"""

import os
import re
import uuid
from pathlib import Path
from typing import Optional


def sanitize_filename(filename: str) -> str:
    """
    Sanitize a filename to prevent path traversal and other injection attacks.

    Args:
        filename: The original filename

    Returns:
        Sanitized filename safe for filesystem use
    """
    if not filename:
        return f"document_{uuid.uuid4().hex[:8]}"

    # Remove path components
    filename = os.path.basename(filename)

    # Remove null bytes
    filename = filename.replace("\x00", "")

    # Remove control characters
    filename = re.sub(r"[\x00-\x1f\x7f-\x9f]", "", filename)

    # Replace problematic characters
    filename = re.sub(r'[<>:"/\\|?*]', "_", filename)

    # Remove leading/trailing dots and spaces
    filename = filename.strip(". ")

    # Limit length
    if len(filename) > 255:
        name, ext = os.path.splitext(filename)
        filename = name[:255 - len(ext)] + ext

    if not filename:
        return f"document_{uuid.uuid4().hex[:8]}"

    return filename


def sanitize_path(path: str) -> str:
    """
    Sanitize a file path to prevent path traversal.

    Args:
        path: The file path to sanitize

    Returns:
        Sanitized absolute path
    """
    path = os.path.normpath(path)

    # Remove any leading .. components
    while path.startswith(".."):
        path = path[3:]

    # Remove leading slashes
    path = path.lstrip("/")

    return path


def validate_extension(filename: str, allowed_extensions: tuple[str, ...]) -> bool:
    """
    Validate that a file has an allowed extension.

    Args:
        filename: The filename to check
        allowed_extensions: Tuple of allowed extensions (e.g., (".docx", ".xlsx"))

    Returns:
        True if extension is allowed
    """
    _, ext = os.path.splitext(filename.lower())
    return ext in allowed_extensions


def detect_format(filename: str, content_type: Optional[str] = None) -> Optional[str]:
    """
    Detect document format from filename and content type.

    Args:
        filename: The filename
        content_type: The MIME content type

    Returns:
        Detected format string or None
    """
    ext_to_format = {
        ".docx": "docx",
        ".doc": "doc",
        ".xlsx": "xlsx",
        ".xls": "xls",
        ".pptx": "pptx",
        ".ppt": "ppt",
        ".rtf": "rtf",
        ".odt": "odt",
        ".ods": "ods",
        ".odp": "odp",
        ".txt": "txt",
        ".html": "html",
        ".htm": "html",
        ".csv": "csv",
    }

    mime_to_format = {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
        "application/msword": "doc",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
        "application/vnd.ms-excel": "xls",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
        "application/vnd.ms-powerpoint": "ppt",
        "application/rtf": "rtf",
        "application/vnd.oasis.opendocument.text": "odt",
        "application/vnd.oasis.opendocument.spreadsheet": "ods",
        "application/vnd.oasis.opendocument.presentation": "odp",
        "text/plain": "txt",
        "text/html": "html",
        "text/csv": "csv",
    }

    # Try content type first
    if content_type and content_type in mime_to_format:
        return mime_to_format[content_type]

    # Try file extension
    _, ext = os.path.splitext(filename.lower())
    return ext_to_format.get(ext)


def generate_job_id() -> str:
    """Generate a unique job ID."""
    return str(uuid.uuid4())


def generate_temp_filename(extension: str = ".tmp") -> str:
    """Generate a unique temporary filename."""
    return f"{uuid.uuid4().hex}{extension}"


def is_safe_path(base_dir: str, target_path: str) -> bool:
    """
    Check if a target path is within the base directory.

    Args:
        base_dir: The base directory
        target_path: The target path to check

    Returns:
        True if the target path is safe (within base_dir)
    """
    try:
        base = Path(base_dir).resolve()
        target = Path(target_path).resolve()
        return str(target).startswith(str(base))
    except (ValueError, OSError):
        return False


def get_file_size_mb(file_path: str) -> float:
    """Get file size in megabytes."""
    try:
        size_bytes = os.path.getsize(file_path)
        return size_bytes / (1024 * 1024)
    except OSError:
        return 0.0


def ensure_directory(path: str) -> None:
    """Create directory if it doesn't exist."""
    os.makedirs(path, exist_ok=True)
