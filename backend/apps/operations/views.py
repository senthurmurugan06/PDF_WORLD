"""
PDFWorld Operations - Views

Internal operational endpoints.
"""
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .degradation import circuit_registry
from .notifications import notification_manager


@api_view(['GET'])
@permission_classes([IsAdminUser])
def degradation_status(request):
    """Circuit breaker status"""
    return Response({
        'breakers': circuit_registry.get_all_status(),
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def notification_status(request):
    """Notification provider status"""
    return Response(notification_manager.get_status())
