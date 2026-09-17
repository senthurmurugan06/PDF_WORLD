"""
PDFWorld Performance App - Backpressure

Implements backpressure mechanisms to prevent system overload.
Controls job acceptance rate based on queue depth, worker capacity,
and system resources.
"""

import logging
from typing import Optional, Tuple
from django.conf import settings

logger = logging.getLogger('performance')


class BackpressureController:
    """
    Controls job acceptance based on system load.

    When the system is overloaded:
    - Returns SYSTEM_BUSY instead of accepting unlimited jobs
    - Throttles job acceptance rate
    - Provides queue depth visibility
    """

    # Thresholds
    QUEUE_DEPTH_WARNING = 50
    QUEUE_DEPTH_CRITICAL = 100
    QUEUE_DEPTH_REJECT = 200

    WORKER_UTILIZATION_WARNING = 0.8
    WORKER_UTILIZATION_CRITICAL = 0.95

    def __init__(self):
        self._queue_depth = 0
        self._active_workers = 0
        self._max_workers = 4

    def update_state(self, queue_depth: int, active_workers: int, max_workers: int = 4):
        """Update current system state"""
        self._queue_depth = queue_depth
        self._active_workers = active_workers
        self._max_workers = max_workers

    def can_accept_job(self) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Check if system can accept a new job.

        Returns:
            (can_accept, error_code, error_message)
        """
        # Check queue depth
        if self._queue_depth >= self.QUEUE_DEPTH_REJECT:
            logger.warning('BACKPRESSURE_REJECT', extra={
                'queue_depth': self._queue_depth,
                'threshold': self.QUEUE_DEPTH_REJECT,
            })
            return False, 'SYSTEM_BUSY', 'System is at capacity. Please try again shortly.'

        # Check worker utilization
        if self._max_workers > 0:
            utilization = self._active_workers / self._max_workers
            if utilization >= self.WORKER_UTILIZATION_CRITICAL:
                logger.warning('BACKPRESSURE_WORKER_OVERLOAD', extra={
                    'active_workers': self._active_workers,
                    'max_workers': self._max_workers,
                    'utilization': utilization,
                })
                return False, 'SYSTEM_BUSY', 'All workers are busy. Please try again shortly.'

        # Warning level - accept but log
        if self._queue_depth >= self.QUEUE_DEPTH_WARNING:
            logger.info('BACKPRESSURE_WARNING', extra={
                'queue_depth': self._queue_depth,
                'threshold': self.QUEUE_DEPTH_WARNING,
            })

        return True, None, None

    def get_status(self) -> dict:
        """Get current backpressure status"""
        utilization = self._active_workers / self._max_workers if self._max_workers > 0 else 0

        if self._queue_depth >= self.QUEUE_DEPTH_REJECT:
            level = 'critical'
        elif self._queue_depth >= self.QUEUE_DEPTH_CRITICAL:
            level = 'elevated'
        elif self._queue_depth >= self.QUEUE_DEPTH_WARNING:
            level = 'warning'
        else:
            level = 'normal'

        return {
            'level': level,
            'queue_depth': self._queue_depth,
            'active_workers': self._active_workers,
            'max_workers': self._max_workers,
            'worker_utilization': round(utilization, 2),
            'can_accept_jobs': self.can_accept_job()[0],
        }

    def get_retry_after_seconds(self) -> int:
        """Get recommended retry-after time based on load"""
        if self._queue_depth >= self.QUEUE_DEPTH_REJECT:
            return 60
        elif self._queue_depth >= self.QUEUE_DEPTH_CRITICAL:
            return 30
        elif self._queue_depth >= self.QUEUE_DEPTH_WARNING:
            return 10
        return 0


class PerUserConcurrencyLimiter:
    """
    Prevent one user from consuming all worker capacity.
    Configurable per-user job limits.
    """

    def __init__(self):
        self._active_by_user = {}

    def can_start_job(self, user_id: int, user_limit: int = 1) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Check if user can start a new job.

        Returns:
            (can_start, error_code, error_message)
        """
        active = self._active_by_user.get(user_id, 0)

        if active >= user_limit:
            logger.info('PER_USER_LIMIT_REACHED', extra={
                'user_id': user_id,
                'active': active,
                'limit': user_limit,
            })
            return False, 'USER_CONCURRENCY_LIMIT', (
                f'You have {active} active job(s). '
                f'Maximum concurrent jobs: {user_limit}.'
            )

        return True, None, None

    def register_job(self, user_id: int):
        """Register a job as active for a user"""
        self._active_by_user[user_id] = self._active_by_user.get(user_id, 0) + 1

    def complete_job(self, user_id: int):
        """Mark a job as completed for a user"""
        if user_id in self._active_by_user:
            self._active_by_user[user_id] = max(0, self._active_by_user[user_id] - 1)
            if self._active_by_user[user_id] == 0:
                del self._active_by_user[user_id]

    def get_user_active_count(self, user_id: int) -> int:
        return self._active_by_user.get(user_id, 0)

    def get_all_active(self) -> dict:
        return self._active_by_user.copy()


class GlobalConcurrencyLimiter:
    """
    Global maximum number of active conversions.
    Configurable via MAX_GLOBAL_CONCURRENT_CONVERSIONS.
    """

    def __init__(self):
        self._active_count = 0

    @property
    def max_concurrent(self) -> int:
        return getattr(settings, 'MAX_GLOBAL_CONCURRENT_CONVERSIONS', 50)

    def can_start(self) -> Tuple[bool, Optional[str], Optional[str]]:
        if self._active_count >= self.max_concurrent:
            logger.info('GLOBAL_CONCURRENCY_LIMIT', extra={
                'active': self._active_count,
                'max': self.max_concurrent,
            })
            return False, 'GLOBAL_CONCURRENCY_EXCEEDED', 'System is at maximum capacity.'
        return True, None, None

    def register(self):
        self._active_count += 1

    def complete(self):
        self._active_count = max(0, self._active_count - 1)

    @property
    def active_count(self) -> int:
        return self._active_count

    @property
    def available(self) -> int:
        return max(0, self.max_concurrent - self._active_count)


# Global instances
backpressure_controller = BackpressureController()
per_user_limiter = PerUserConcurrencyLimiter()
global_limiter = GlobalConcurrencyLimiter()
