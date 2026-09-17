"""
Cleanup Service.
Periodically cleans up temporary files and old jobs.
"""

from __future__ import annotations

import asyncio
import threading
import time
from typing import Optional

from ..config.settings import settings
from ..utils.logger import ServiceLogger

logger = ServiceLogger("libreoffice-service.cleanup")


class CleanupService:
    """Manages periodic cleanup of temporary files."""

    def __init__(self, storage_service: "StorageService", job_service: "JobService") -> None:
        from .StorageService import StorageService
        from .JobService import JobService

        self._storage: StorageService = storage_service
        self._jobs: JobService = job_service
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._interval = settings.storage.cleanup_interval_seconds
        self._stop_event = threading.Event()

    def start(self) -> None:
        """Start the cleanup service."""
        if self._running:
            return

        self._running = True
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()
        logger.info("Cleanup service started")

    def stop(self) -> None:
        """Stop the cleanup service."""
        self._running = False
        self._stop_event.set()
        if self._thread:
            self._thread.join(timeout=5)
        logger.info("Cleanup service stopped")

    def _run(self) -> None:
        """Main cleanup loop."""
        while self._running:
            try:
                self._cleanup()
            except Exception as e:
                logger.error(f"Cleanup error: {e}", exc_info=True)

            self._stop_event.wait(self._interval)

    def _cleanup(self) -> None:
        """Perform cleanup of old files."""
        cleaned = self._storage.cleanup_old_files()
        if cleaned > 0:
            logger.info(f"Cleaned up {cleaned} old files", cleaned_count=cleaned)

    def cleanup_now(self) -> int:
        """Perform immediate cleanup."""
        return self._storage.cleanup_old_files(max_age_seconds=0)
