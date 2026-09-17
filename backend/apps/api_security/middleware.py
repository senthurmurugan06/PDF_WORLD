"""
PDFWorld API Security - Middleware

Rate limiting, abuse blocking, and request security enforcement.
"""

import logging
import time
from django.conf import settings
from django.http import JsonResponse
from rest_framework import status

from .services import BlockService, SecurityLogger
from .models import SecurityEvent

logger = logging.getLogger('security')


def _get_client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '0.0.0.0')


class AbuseBlockMiddleware:
    """Check incoming requests against active abuse blocks"""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        ip = _get_client_ip(request)
        user = getattr(request, 'user', None)
        if user and user.is_authenticated:
            is_blocked, block = BlockService.is_blocked(user=user, ip=ip)
        else:
            is_blocked, block = BlockService.is_blocked(ip=ip)

        if is_blocked and block:
            return JsonResponse({
                'error': {
                    'code': 'BLOCKED',
                    'message': 'Your access has been temporarily restricted due to suspicious activity.',
                }
            }, status=status.HTTP_403_FORBIDDEN)

        return self.get_response(request)


class SecurityEventMiddleware:
    """Add security context to requests and log suspicious patterns"""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request._security_start_time = time.time()
        request._security_ip = _get_client_ip(request)

        response = self.get_response(request)

        # Log slow requests as potential abuse
        elapsed = time.time() - getattr(request, '_security_start_time', time.time())
        if elapsed > 30:
            logger.warning('SLOW_REQUEST', extra={
                'path': request.path,
                'method': request.method,
                'elapsed': elapsed,
                'ip': getattr(request, '_security_ip', ''),
            })

        return response
