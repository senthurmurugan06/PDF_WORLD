"""
PDFWorld Usage App - Redis Rate Limiter

Redis-based rate limiting with atomic operations.
Supports per-user, per-IP, and global rate limits.

Redis Failure Policy:
- Rate limiting: Fail-open (allow request if Redis unavailable)
  Reason: Availability over strictness for rate limiting
- Concurrency tracking: Fail-open (allow conversion if Redis unavailable)
  Reason: Concurrency limits are protection, not security
- Logging: All Redis failures are logged as warnings
"""

import time
import logging
from functools import wraps
from django.conf import settings
from django.http import JsonResponse
from rest_framework import status

logger = logging.getLogger(__name__)

# Default Redis URL if not configured
REDIS_URL = getattr(settings, 'REDIS_URL', 'redis://127.0.0.1:6379/0')

# Redis connection timeout (seconds)
REDIS_TIMEOUT = 5


def get_redis_client():
    """Get Redis client with connection timeout"""
    try:
        import redis
        return redis.from_url(
            REDIS_URL,
            decode_responses=True,
            socket_timeout=REDIS_TIMEOUT,
            socket_connect_timeout=REDIS_TIMEOUT,
        )
    except Exception as e:
        logger.warning(f'REDIS_CONNECTION_FAILED: {str(e)}', extra={'redis_url': REDIS_URL})
        return None


def check_redis_health():
    """Check Redis health status"""
    try:
        client = get_redis_client()
        if client is None:
            return False, 'Redis client unavailable'
        client.ping()
        return True, 'Redis healthy'
    except Exception as e:
        return False, f'Redis health check failed: {str(e)}'


class RateLimiter:
    """
    Redis-based rate limiter using sliding window.

    Keys:
        rl:user:{user_id}:api - General API rate limit
        rl:user:{user_id}:conversion - Conversion-specific rate limit
        rl:user:{user_id}:upload - Upload-specific rate limit
        rl:ip:{ip}:api - IP-based rate limit for unauthenticated
    """

    SCOPE_KEYS = {
        'api': 'rl:{prefix}:api',
        'conversion': 'rl:{prefix}:conversion',
        'upload': 'rl:{prefix}:upload',
    }

    def __init__(self):
        self.redis = get_redis_client()

    def is_available(self):
        """Check if Redis is available"""
        return self.redis is not None

    def _get_key(self, scope, user_id=None, ip=None):
        """Generate Redis key for rate limit"""
        prefix = f'user:{user_id}' if user_id else f'ip:{ip}'
        template = self.SCOPE_KEYS.get(scope, 'rl:{prefix}:api')
        return template.format(prefix=prefix)

    def check_rate_limit(self, scope, limit, window_seconds, user_id=None, ip=None):
        """
        Check if request is within rate limit using sliding window.

        Returns:
            (allowed, remaining, retry_after, reset_at)
        """
        if not self.is_available():
            logger.warning('RATE_LIMIT_REDIS_UNAVAILABLE', extra={'scope': scope, 'user_id': user_id})
            return True, limit, 0, 0

        key = self._get_key(scope, user_id=user_id, ip=ip)
        now = time.time()
        window_start = now - window_seconds

        pipe = self.redis.pipeline(True)
        try:
            # Remove old entries outside the window
            pipe.zremrangebyscore(key, 0, window_start)
            # Count current entries
            pipe.zcard(key)
            # Add current request
            pipe.zadd(key, {f'{now}': now})
            # Set expiry on the key
            pipe.expire(key, window_seconds)
            results = pipe.execute()

            current_count = results[1]

            if current_count >= limit:
                # Rate limit exceeded - get oldest entry to calculate retry
                oldest = self.redis.zrange(key, 0, 0, withscores=True)
                if oldest:
                    retry_after = int(oldest[0][1] + window_seconds - now) + 1
                else:
                    retry_after = window_seconds
                reset_at = int(now + window_seconds)
                logger.info('RATE_LIMIT_REJECTED', extra={
                    'scope': scope, 'user_id': user_id, 'ip': ip,
                    'limit': limit, 'retry_after': retry_after,
                })
                return False, 0, max(1, retry_after), reset_at

            remaining = limit - current_count - 1
            reset_at = int(now + window_seconds)
            logger.debug('RATE_LIMIT_ALLOWED', extra={
                'scope': scope, 'user_id': user_id,
                'remaining': remaining, 'limit': limit,
            })
            return True, max(0, remaining), 0, reset_at

        except Exception as e:
            logger.error(f'RATE_LIMIT_CHECK_FAILED: {str(e)}', extra={'scope': scope, 'user_id': user_id})
            # Fail open - allow request if Redis fails
            return True, limit, 0, 0
        finally:
            pipe.close()

    def get_usage(self, scope, window_seconds, user_id=None, ip=None):
        """Get current usage count for a scope"""
        if not self.is_available():
            return 0

        key = self._get_key(scope, user_id=user_id, ip=ip)
        now = time.time()
        window_start = now - window_seconds

        try:
            self.redis.zremrangebyscore(key, 0, window_start)
            return self.redis.zcard(key)
        except Exception:
            return 0

    def reset(self, scope, user_id=None, ip=None):
        """Reset rate limit for a scope"""
        if not self.is_available():
            return

        key = self._get_key(scope, user_id=user_id, ip=ip)
        try:
            self.redis.delete(key)
        except Exception as e:
            logger.error(f'Rate limit reset failed: {str(e)}')


class ConcurrencyTracker:
    """
    Track active concurrent conversions per user and globally.

    Keys:
        conv:active:{user_id} - Set of active conversion IDs per user
        conv:global:active - Set of all active conversion IDs globally
    """

    def __init__(self):
        self.redis = get_redis_client()

    def is_available(self):
        return self.redis is not None

    def start_conversion(self, conversion_id, user_id):
        """Register a conversion as active"""
        if not self.is_available():
            logger.warning('CONCURRENCY_TRACKER_REDIS_UNAVAILABLE', extra={'conversion_id': conversion_id, 'user_id': user_id})
            return True

        try:
            pipe = self.redis.pipeline(True)
            pipe.sadd(f'conv:active:{user_id}', conversion_id)
            pipe.sadd('conv:global:active', conversion_id)
            pipe.expire(f'conv:active:{user_id}', 3600)  # 1hr safety expiry
            pipe.expire('conv:global:active', 3600)
            pipe.execute()
            logger.info('CONVERSION_STARTED', extra={'conversion_id': conversion_id, 'user_id': user_id})
            return True
        except Exception as e:
            logger.error(f'CONCURRENCY_START_FAILED: {str(e)}', extra={'conversion_id': conversion_id, 'user_id': user_id})
            return True  # Fail open

    def end_conversion(self, conversion_id, user_id):
        """Remove a conversion from active tracking"""
        if not self.is_available():
            return

        try:
            pipe = self.redis.pipeline(True)
            pipe.srem(f'conv:active:{user_id}', conversion_id)
            pipe.srem('conv:global:active', conversion_id)
            pipe.execute()
            logger.info('CONVERSION_COMPLETED', extra={'conversion_id': conversion_id, 'user_id': user_id})
        except Exception as e:
            logger.error(f'CONCURRENCY_END_FAILED: {str(e)}', extra={'conversion_id': conversion_id, 'user_id': user_id})

    def get_user_active_count(self, user_id):
        """Get number of active conversions for a user"""
        if not self.is_available():
            return 0

        try:
            return self.redis.scard(f'conv:active:{user_id}')
        except Exception:
            return 0

    def get_global_active_count(self):
        """Get number of active conversions globally"""
        if not self.is_available():
            return 0

        try:
            return self.redis.scard('conv:global:active')
        except Exception:
            return 0

    def can_start_conversion(self, user_id, user_limit, global_limit):
        """Check if a user can start a new conversion"""
        user_active = self.get_user_active_count(user_id)
        global_active = self.get_global_active_count()

        if user_active >= user_limit:
            logger.info('CONCURRENT_LIMIT_REJECTED', extra={
                'user_id': user_id, 'user_active': user_active, 'user_limit': user_limit,
            })
            return False, 'CONCURRENT_LIMIT_EXCEEDED', f'You have {user_active} active conversion(s). Wait for them to complete.'
        if global_active >= global_limit:
            logger.info('GLOBAL_LIMIT_REJECTED', extra={
                'global_active': global_active, 'global_limit': global_limit,
            })
            return False, 'GLOBAL_CONCURRENCY_EXCEEDED', 'System is at capacity. Please try again shortly.'

        return True, None, None


# Global instances
rate_limiter = RateLimiter()
concurrency_tracker = ConcurrencyTracker()
