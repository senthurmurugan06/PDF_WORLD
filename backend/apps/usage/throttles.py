"""
PDFWorld Usage App - Throttle Classes

DRF throttle classes with rate limit headers.
"""

import time
from rest_framework.throttling import BaseThrottle
from django.http import JsonResponse
from .rate_limiter import rate_limiter


class RedisRateThrottle(BaseThrottle):
    """
    Redis-based rate throttle with standard headers.

    Returns X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset headers.
    Returns 429 with Retry-After when exceeded.
    """

    scope = 'api'
    rate_limit_attr = 'requests_per_minute'  # Default
    rate = 60  # requests per minute
    window = 60  # seconds

    def get_rate_limit(self, request):
        """Get rate limit for user's plan"""
        user = getattr(request, 'user', None)
        if user and user.is_authenticated:
            profile = getattr(user, 'profile', None)
            plan = profile.plan if profile else 'free'
            from .models import UsageLimit
            limits = UsageLimit.get_for_plan(plan)
            return getattr(limits, self.rate_limit_attr, self.rate)
        return self.rate

    def allow_request(self, request, view):
        """Check if request is allowed"""
        user = getattr(request, 'user', None)
        ip = self.get_ident(request)

        if user and user.is_authenticated:
            user_id = user.id
            ip = None
        else:
            user_id = None

        limit = self.get_rate_limit(request)
        allowed, remaining, retry_after, reset_at = rate_limiter.check_rate_limit(
            scope=self.scope,
            limit=limit,
            window_seconds=self.window,
            user_id=user_id,
            ip=ip,
        )

        # Store for response headers
        self.rate_limit_remaining = remaining
        self.rate_limit_limit = limit
        self.rate_limit_reset = reset_at
        self.retry_after = retry_after

        # Store throttle info on request for header injection
        if not hasattr(request, '_throttle_info'):
            request._throttle_info = {}
        request._throttle_info[self.scope] = {
            'limit': limit,
            'remaining': remaining,
            'reset': reset_at,
        }

        if not allowed:
            self.wait = retry_after

        return allowed

    def get_cache_key(self, request, view):
        return None

    def throttle_failure(self):
        return False

    def get_throttle_info(self):
        """Return rate limit info for response headers"""
        return {
            'limit': getattr(self, 'rate_limit_limit', self.rate),
            'remaining': getattr(self, 'rate_limit_remaining', 0),
            'reset': getattr(self, 'rate_limit_reset', 0),
        }


class ConversionRateThrottle(RedisRateThrottle):
    """Rate limit for conversion creation"""
    scope = 'conversion'
    rate_limit_attr = 'conversion_requests_per_minute'
    rate = 10
    window = 60


class UploadRateThrottle(RedisRateThrottle):
    """Rate limit for file uploads"""
    scope = 'upload'
    rate_limit_attr = 'upload_requests_per_minute'
    rate = 20
    window = 60
