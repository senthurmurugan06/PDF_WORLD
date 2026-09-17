"""
PDFWorld API Security - Decorators

Rate limiting, idempotency, authorization, and abuse protection decorators.
"""

import functools
import hashlib
import json
import logging

from django.conf import settings
from django.http import JsonResponse
from rest_framework import status

from .services import (
    BlockService,
    IdempotencyService,
    SecurityLogger,
    abuse_detector,
    idempotency_service,
)
from .models import SecurityEvent

logger = logging.getLogger('security')


def _get_client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '0.0.0.0')


def get_rate_limiter():
    """Get rate limiter instance"""
    try:
        from apps.usage.rate_limiter import rate_limiter
        return rate_limiter
    except ImportError:
        return None


def rate_limit(scope='api', limit=None, window=60):
    """
    Rate limit decorator.

    Args:
        scope: Rate limit scope (api, conversion, upload, download, auth)
        limit: Max requests in window (defaults from settings)
        window: Time window in seconds
    """
    def decorator(view_func):
        @functools.wraps(view_func)
        def wrapper(request, *args, **kwargs):
            rl = get_rate_limiter()
            if rl is None or not rl.is_available():
                return view_func(request, *args, **kwargs)

            settings_key = f'RATE_LIMIT_{scope.upper()}_{window}s'
            actual_limit = limit or getattr(settings, settings_key, None)
            if actual_limit is None:
                defaults = {
                    'api': 100,
                    'conversion': 20,
                    'upload': 30,
                    'download': 50,
                    'auth': 10,
                    'admin': 200,
                }
                actual_limit = defaults.get(scope, 100)

            user_id = None
            ip = _get_client_ip(request)
            if hasattr(request, 'user') and request.user and request.user.is_authenticated:
                user_id = request.user.id

            allowed, remaining, retry_after, reset_at = rl.check_rate_limit(
                scope, actual_limit, window, user_id=user_id, ip=ip,
            )

            if not allowed:
                SecurityLogger.log_rate_limit(
                    event_type=SecurityEvent.EventType.RATE_LIMITED,
                    limit_type=scope,
                    limit_value=actual_limit,
                    window=window,
                    user=request.user if hasattr(request, 'user') and request.user.is_authenticated else None,
                    request=request,
                )

                response = JsonResponse({
                    'error': {
                        'code': 'RATE_LIMITED',
                        'message': 'Too many requests. Please try again later.',
                        'retry_after': retry_after,
                    }
                }, status=status.HTTP_429_TOO_MANY_REQUESTS)
                response['Retry-After'] = str(retry_after)
                response['X-RateLimit-Limit'] = str(actual_limit)
                response['X-RateLimit-Remaining'] = '0'
                response['X-RateLimit-Reset'] = str(reset_at)
                return response

            response = view_func(request, *args, **kwargs)

            response['X-RateLimit-Limit'] = str(actual_limit)
            response['X-RateLimit-Remaining'] = str(remaining)
            response['X-RateLimit-Reset'] = str(reset_at)

            return response
        return wrapper
    return decorator


def require_authentication(view_func):
    """Ensure user is authenticated"""
    @functools.wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not hasattr(request, 'user') or not request.user or not request.user.is_authenticated:
            SecurityLogger.log_auth_failure(
                user=None,
                request=request,
                reason='Unauthenticated access attempt',
            )
            return JsonResponse({
                'error': {
                    'code': 'UNAUTHORIZED',
                    'message': 'Authentication required.',
                }
            }, status=status.HTTP_401_UNAUTHORIZED)
        return view_func(request, *args, **kwargs)
    return wrapper


def require_admin(view_func):
    """Ensure user is an admin"""
    @functools.wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not hasattr(request, 'user') or not request.user or not request.user.is_authenticated:
            SecurityLogger.log_auth_failure(
                user=None,
                request=request,
                reason='Unauthenticated admin access attempt',
            )
            return JsonResponse({
                'error': {
                    'code': 'UNAUTHORIZED',
                    'message': 'Authentication required.',
                }
            }, status=status.HTTP_401_UNAUTHORIZED)

        if not request.user.is_staff and not request.user.is_superuser:
            SecurityLogger.log_event(
                event_type=SecurityEvent.EventType.ADMIN_AUTH_FAILURE,
                severity=SecurityEvent.Severity.HIGH,
                user=request.user,
                request=request,
                result='DENIED',
            )
            return JsonResponse({
                'error': {
                    'code': 'FORBIDDEN',
                    'message': 'Admin access required.',
                }
            }, status=status.HTTP_403_FORBIDDEN)

        return view_func(request, *args, **kwargs)
    return wrapper


def require_own_resource(get_resource_user_id):
    """
    Ensure user owns the requested resource.

    Args:
        get_resource_user_id: Callable that takes (request, *args, **kwargs) and returns
                              the user_id that owns the resource, or None if not found.
    """
    def decorator(view_func):
        @functools.wraps(view_func)
        def wrapper(request, *args, **kwargs):
            if not hasattr(request, 'user') or not request.user or not request.user.is_authenticated:
                return JsonResponse({
                    'error': {'code': 'UNAUTHORIZED', 'message': 'Authentication required.'}
                }, status=status.HTTP_401_UNAUTHORIZED)

            resource_user_id = get_resource_user_id(request, *args, **kwargs)

            if resource_user_id is None:
                return JsonResponse({
                    'error': {'code': 'NOT_FOUND', 'message': 'Resource not found.'}
                }, status=status.HTTP_404_NOT_FOUND)

            if str(resource_user_id) != str(request.user.id):
                SecurityLogger.log_idor_attempt(
                    user=request.user,
                    request=request,
                    target_type=view_func.__name__,
                    target_id=kwargs.get('pk', kwargs.get('id', 'unknown')),
                )
                return JsonResponse({
                    'error': {'code': 'FORBIDDEN', 'message': 'Access denied.'}
                }, status=status.HTTP_403_FORBIDDEN)

            return view_func(request, *args, **kwargs)
        return wrapper
    return decorator


def idempotent(operation_type):
    """
    Idempotency decorator for expensive operations.

    Ensures repeated requests with same key don't create duplicate work.
    """
    def decorator(view_func):
        @functools.wraps(view_func)
        def wrapper(request, *args, **kwargs):
            if not hasattr(request, 'user') or not request.user or not request.user.is_authenticated:
                return view_func(request, *args, **kwargs)

            idempotency_key = request.headers.get('X-Idempotency-Key')
            if not idempotency_key:
                return view_func(request, *args, **kwargs)

            user = request.user
            full_key = IdempotencyService.generate_key(
                user.id, operation_type, idempotency_key
            )

            existing = IdempotencyService.check_key(full_key, user)
            if existing:
                if isinstance(existing, dict) and existing.get('pending'):
                    return JsonResponse({
                        'error': {'code': 'PENDING', 'message': 'Operation in progress.'}
                    }, status=status.HTTP_409_CONFLICT)
                return JsonResponse(existing, status=status.HTTP_200_OK)

            acquired = IdempotencyService.acquire_key(full_key, user, operation_type)
            if not acquired:
                return JsonResponse({
                    'error': {'code': 'CONFLICT', 'message': 'Operation already in progress.'}
                }, status=status.HTTP_409_CONFLICT)

            try:
                response = view_func(request, *args, **kwargs)
                if hasattr(response, 'data'):
                    result = response.data
                elif hasattr(response, 'content'):
                    try:
                        result = json.loads(response.content)
                    except (json.JSONDecodeError, UnicodeDecodeError):
                        result = {'status': 'completed'}
                else:
                    result = {'status': 'completed'}

                if response.status_code < 400:
                    IdempotencyService.complete_key(full_key, user, result, response.status_code)
                else:
                    IdempotencyService.fail_key(full_key, user, result)

                return response
            except Exception as e:
                IdempotencyService.fail_key(full_key, user, {'error': str(e)})
                raise

        return wrapper
    return decorator


def check_abuse(pattern_check):
    """
    Abuse detection decorator.

    Args:
        pattern_check: Callable that returns True if abuse detected
    """
    def decorator(view_func):
        @functools.wraps(view_func)
        def wrapper(request, *args, **kwargs):
            if pattern_check(request):
                return JsonResponse({
                    'error': {
                        'code': 'ABUSE_DETECTED',
                        'message': 'Suspicious activity detected. Please try again later.',
                    }
                }, status=status.HTTP_429_TOO_MANY_REQUESTS)
            return view_func(request, *args, **kwargs)
        return wrapper
    return decorator
