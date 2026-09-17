"""
Storage Service.
Manages temporary file storage and cleanup.
"""

from __future__ import annotations

import os
import shutil
import tempfile
import time
from typing import Optional

from ..config.settings import settings
from ..utils.logger import ServiceLogger
from ..utils.sanitizer import (
    ensure_directory,
    generate_temp_filename,
    sanitize_filename,
)

logger = ServiceLogger("libreoffice-service.storage")


class StorageService:
    """Manages file storage for conversion jobs."""

    def __init__(self) -> None:
        self.temp_dir = settings.storage.temp_dir
        self.output_dir = settings.storage.output_dir
        ensure_directory(self.temp_dir)
        ensure_directory(self.output_dir)

    def save_upload(self, content: bytes, filename: str, job_id: str) -> str:
        """
        Save an uploaded file to temporary storage.

        Args:
            content: File content bytes
            filename: Original filename
            job_id: Unique job identifier

        Returns:
            Path to the saved file
        """
        safe_name = sanitize_filename(filename)
        job_dir = os.path.join(self.temp_dir, job_id)
        ensure_directory(job_dir)

        file_path = os.path.join(job_dir, safe_name)

        with open(file_path, "wb") as f:
            f.write(content)

        logger.info(
            f"Upload saved: {filename} ({len(content)} bytes)",
            job_id=job_id,
            file_path=file_path,
            file_size=len(content),
        )

        return file_path

    def get_output_path(self, job_id: str, output_format: str) -> str:
        """Get the output file path for a job."""
        return os.path.join(self.output_dir, job_id, f"output.{output_format}")

    def get_job_output_dir(self, job_id: str) -> str:
        """Get the output directory for a job."""
        return os.path.join(self.output_dir, job_id)

    def read_output(self, job_id: str) -> Optional[bytes]:
        """
        Read the output file for a completed job.

        Args:
            job_id: The job identifier

        Returns:
            File content bytes or None
        """
        output_dir = self.get_job_output_dir(job_id)

        try:
            for f in os.listdir(output_dir):
                if f.startswith("output.") or f.endswith((".pdf", ".png", ".jpeg", ".svg")):
                    file_path = os.path.join(output_dir, f)
                    with open(file_path, "rb") as fh:
                        return fh.read()
        except (OSError, IOError) as e:
            logger.error(f"Failed to read output for job {job_id}: {e}", job_id=job_id)

        return None

    def get_output_filename(self, job_id: str, input_filename: str, output_format: str) -> str:
        """Generate output filename from input filename."""
        base_name = os.path.splitext(sanitize_filename(input_filename))[0]
        ext_map = {
            "pdf": "pdf",
            "pdf/a": "pdf",
            "png": "png",
            "jpeg": "jpeg",
            "svg": "svg",
        }
        ext = ext_map.get(output_format, output_format)
        return f"{base_name}.{ext}"

    def cleanup_job(self, job_id: str) -> None:
        """Clean up all files for a job."""
        # Clean up temp directory
        temp_job_dir = os.path.join(self.temp_dir, job_id)
        self._remove_directory(temp_job_dir)

        # Clean up output directory
        output_job_dir = os.path.join(self.output_dir, job_id)
        self._remove_directory(output_job_dir)

        logger.info(f"Cleaned up job files: {job_id}", job_id=job_id)

    def cleanup_old_files(self, max_age_seconds: Optional[int] = None) -> int:
        """
        Clean up files older than max_age_seconds.

        Returns:
            Number of files cleaned up
        """
        if max_age_seconds is None:
            max_age_seconds = settings.storage.max_age_seconds

        count = 0
        count += self._cleanup_directory(self.temp_dir, max_age_seconds)
        count += self._cleanup_directory(self.output_dir, max_age_seconds)

        if count > 0:
            logger.info(f"Cleaned up {count} old files", count=count)

        return count

    def get_storage_stats(self) -> dict:
        """Get storage statistics."""
        temp_size = self._get_directory_size(self.temp_dir)
        output_size = self._get_directory_size(self.output_dir)

        return {
            "temp_dir_size_mb": temp_size / (1024 * 1024),
            "output_dir_size_mb": output_size / (1024 * 1024),
            "temp_dir": self.temp_dir,
            "output_dir": self.output_dir,
        }

    def _remove_directory(self, path: str) -> None:
        """Remove a directory and its contents."""
        try:
            if os.path.exists(path):
                shutil.rmtree(path, ignore_errors=True)
        except OSError as e:
            logger.warning(f"Failed to remove directory {path}: {e}")

    def _cleanup_directory(self, directory: str, max_age_seconds: int) -> int:
        """Clean up old files in a directory."""
        count = 0
        now = time.time()

        try:
            for root, dirs, files in os.walk(directory):
                for name in files:
                    file_path = os.path.join(root, name)
                    try:
                        if os.path.getmtime(file_path) < now - max_age_seconds:
                            os.remove(file_path)
                            count += 1
                    except OSError:
                        pass

                # Remove empty directories
                for name in dirs:
                    dir_path = os.path.join(root, name)
                    try:
                        if not os.listdir(dir_path):
                            os.rmdir(dir_path)
                    except OSError:
                        pass
        except OSError as e:
            logger.warning(f"Error during cleanup: {e}")

        return count

    def _get_directory_size(self, directory: str) -> int:
        """Calculate total size of a directory in bytes."""
        total_size = 0
        try:
            for root, dirs, files in os.walk(directory):
                for f in files:
                    fp = os.path.join(root, f)
                    try:
                        total_size += os.path.getsize(fp)
                    except OSError:
                        pass
        except OSError:
            pass
        return total_size
