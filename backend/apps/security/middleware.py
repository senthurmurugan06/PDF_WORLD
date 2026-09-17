"""
PDFWorld Security - Middleware

Security headers, CSRF protection, and request validation.
"""

import logging
import re
from django.conf import settings
from django.http import HttpResponseForbidden

logger = logging.getLogger('security')


class SecurityHeadersMiddleware:
    """
    Add security headers to all responses.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)

        # Security headers
        response['X-Content-Type-Options'] = 'nosniff'
        response['X-Frame-Options'] = 'DENY'
        response['X-XSS-Protection'] = '1; mode=block'
        response['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        response['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()'

        # HSTS (only if HTTPS)
        if request.is_secure() or request.META.get('HTTP_X_FORWARDED_PROTO') == 'https':
            response['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'

        # Content Security Policy
        if hasattr(settings, 'CONTENT_SECURITY_POLICY'):
            csp = settings.CONTENT_SECURITY_POLICY
            csp_value = '; '.join(f'{k} {v}' for k, v in csp.items())
            response['Content-Security-Policy'] = csp_value

        return response


class PathTraversalProtectionMiddleware:
    """
    Block requests containing path traversal attempts.
    """

    TRAVERSAL_PATTERNS = [
        r'\.\./',
        r'\.\.\\',
        r'%2e%2e/',
        r'%2e%2e%2f',
        r'%252e%252e%252f',
        r'\.\.%2f',
        r'\.\.%5c',
    ]

    def __init__(self, get_response):
        self.get_response = get_response
        self._compiled = [re.compile(p, re.IGNORECASE) for p in self.TRAVERSAL_PATTERNS]

    def __call__(self, request):
        # Check URL path
        path = request.path
        query = request.META.get('QUERY_STRING', '')

        for pattern in self._compiled:
            if pattern.search(path) or pattern.search(query):
                logger.warning('PATH_TRAVERSAL_BLOCKED', extra={
                    'path': path,
                    'query': query,
                    'ip': self._get_client_ip(request),
                })
                return HttpResponseForbidden('Forbidden')

        return self.get_response(request)

    def _get_client_ip(self, request):
        xff = request.META.get('HTTP_X_FORWARDED_FOR')
        if xff:
            return xff.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR', '')


class RequestSizeLimitMiddleware:
    """
    Limit request body size to prevent DoS.
    """

    def __init__(self, get_response):
        self.get_response = get_response
        self.max_size = getattr(settings, 'MAX_REQUEST_SIZE_BYTES', 100 * 1024 * 1024)  # 100MB default

    def __call__(self, request):
        content_length = request.META.get('CONTENT_LENGTH')
        if content_length and content_length.isdigit():
            if int(content_length) > self.max_size:
                logger.warning('REQUEST_TOO_LARGE', extra={
                    'content_length': content_length,
                    'max_size': self.max_size,
                    'path': request.path,
                })
                return HttpResponseForbidden('Request too large')

        return self.get_response(request)
