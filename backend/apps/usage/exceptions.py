"""
PDFWorld Usage App - Custom Exception Handler

Returns consistent error format with rate limit headers.
"""

import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status as http_status

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """
    Custom exception handler that adds rate limit headers
    and consistent error format.
    """
    response = exception_handler(exc, context)

    if response is None:
        # Unhandled exception
        return Response({
            'success': False,
            'error': {
                'code': 'INTERNAL_ERROR',
                'message': 'An internal error occurred.',
            },
        }, status=http_status.HTTP_500_INTERNAL_SERVER_ERROR)

    # Add standard error format
    if isinstance(response.data, dict):
        if 'detail' in response.data:
            response.data = {
                'success': False,
                'error': {
                    'code': 'REQUEST_FAILED',
                    'message': str(response.data['detail']),
                },
            }
        elif 'error' not in response.data:
            response.data = {
                'success': False,
                'error': {
                    'code': 'REQUEST_FAILED',
                    'message': str(response.data),
                },
            }

    return response
