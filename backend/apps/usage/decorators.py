"""
PDFWorld Usage App - Decorators

Quota enforcement and concurrency decorators for views.
"""

import functools
import logging
from django.http import JsonResponse
from rest_framework import status

from .quota_service import quota_service
from .rate_limiter import concurrency_tracker

logger = logging.getLogger(__name__)


def require_quota(view_func):
    """
    Decorator: Check and reserve conversion quota before processing.

    Flow:
    1. Rate limit check
    2. Daily quota check
    3. Monthly quota check
    4. Concurrent limit check
    5. Atomic quota reservation
    6. Execute view
    7. Finalize on success/failure
    """
    @functools.wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = request.user

        if not user or not user.is_authenticated:
            return view_func(request, *args, **kwargs)

        # Check daily quota
        allowed, code, msg = quota_service.check_daily_quota(user)
        if not allowed:
            return JsonResponse({
                'success': False,
                'error': {
                    'code': code,
                    'message': msg,
                },
            }, status=429)

        # Check monthly quota
        allowed, code, msg = quota_service.check_monthly_quota(user)
        if not allowed:
            return JsonResponse({
                'success': False,
                'error': {
                    'code': code,
                    'message': msg,
                },
            }, status=429)

        # Check concurrent limit
        allowed, code, msg = quota_service.check_concurrent(user)
        if not allowed:
            return JsonResponse({
                'success': False,
                'error': {
                    'code': code,
                    'message': msg,
                },
            }, status=429)

        # Atomic quota reservation
        reserved, code, msg = quota_service.reserve_quota(user)
        if not reserved:
            return JsonResponse({
                'success': False,
                'error': {
                    'code': code,
                    'message': msg,
                },
            }, status=429)

        # Execute view
        try:
            response = view_func(request, *args, **kwargs)
            return response
        except Exception as e:
            # Release quota on system error
            quota_service.release_quota(user, was_successful=False)
            raise

    return wrapper


def track_api_request(view_func):
    """Decorator: Track API request count"""
    @functools.wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = request.user
        if user and user.is_authenticated:
            quota_service.increment_api_request(user)
        return view_func(request, *args, **kwargs)
    return wrapper


def require_concurrent_limit(view_func):
    """Decorator: Check concurrent conversion limit"""
    @functools.wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = request.user
        if user and user.is_authenticated:
            allowed, code, msg = quota_service.check_concurrent(user)
            if not allowed:
                return JsonResponse({
                    'success': False,
                    'error': {
                        'code': code,
                        'message': msg,
                    },
                }, status=429)
        return view_func(request, *args, **kwargs)
    return wrapper
