"""
PDFWorld Health App - Views
"""

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from django.db import connection
import time


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """
    Health check endpoint.
    
    GET /api/health/
    
    Response:
    {
        "status": "ok",
        "service": "pdfworld-api",
        "timestamp": "2024-01-01T00:00:00Z",
        "checks": {
            "database": "ok",
            "response_time_ms": 12
        }
    }
    """
    start_time = time.time()
    
    # Check database connection
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        db_status = 'ok'
    except Exception as e:
        db_status = f'error: {str(e)}'
    
    response_time_ms = int((time.time() - start_time) * 1000)
    
    return Response({
        'status': 'ok',
        'service': 'pdfworld-api',
        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'checks': {
            'database': db_status,
            'response_time_ms': response_time_ms,
        }
    })
