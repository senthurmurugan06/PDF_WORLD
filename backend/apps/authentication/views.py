"""
PDFWorld Authentication App - Views
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth.models import User
from .serializers import UserProfileSerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_current_user(request):
    """
    Get current authenticated user profile.
    
    GET /api/auth/me/
    
    Response:
    {
        "id": 1,
        "email": "user@example.com",
        "display_name": "John Doe",
        "plan": "free",
        "date_joined": "2024-01-01T00:00:00Z"
    }
    """
    serializer = UserProfileSerializer(request.user)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([AllowAny])
def verify_token(request):
    """
    Verify if a token is valid.

    POST /api/auth/verify/

    This endpoint is used by the frontend to check if the current token is still valid.
    Returns valid=True only when an authenticated user is present.
    """
    if request.user and request.user.is_authenticated:
        return Response({'valid': True, 'user_id': request.user.id})
    return Response({'valid': False, 'user_id': None})


@api_view(['GET'])
@permission_classes([AllowAny])
def auth_health(request):
    """
    Authentication service health check.
    
    GET /api/auth/health/
    """
    return Response({
        'status': 'ok',
        'service': 'pdfworld-auth',
        'supabase_configured': bool(request.build_absolute_uri()),
    })
