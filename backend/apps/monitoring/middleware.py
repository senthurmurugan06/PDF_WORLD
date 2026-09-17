"""
PDFWorld Monitoring - Correlation ID Middleware

Propagates request_id through entire request lifecycle.
"""

import uuid
import threading

# Thread-local storage for correlation IDs
_request_local = threading.local()


def get_request_id() -> str:
    """Get current request ID from thread-local storage"""
    return getattr(_request_local, 'request_id', '')


def set_request_id(request_id: str):
    """Set request ID in thread-local storage"""
    _request_local.request_id = request_id


def generate_request_id() -> str:
    """Generate a new unique request ID"""
    return uuid.uuid4().hex[:16]


class CorrelationIDMiddleware:
    """
    Middleware that:
    1. Extracts X-Request-ID from incoming headers, or generates one
    2. Stores it in thread-local storage for logging
    3. Adds it to response headers
    """

    HEADER_NAME = 'HTTP_X_REQUEST_ID'
    RESPONSE_HEADER = 'X-Request-ID'

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Extract or generate request ID
        request_id = request.META.get(self.HEADER_NAME) or generate_request_id()
        set_request_id(request_id)

        # Store on request object for views
        request.request_id = request_id

        # Process request
        response = self.get_response(request)

        # Add to response headers
        response[self.RESPONSE_HEADER] = request_id

        return response
