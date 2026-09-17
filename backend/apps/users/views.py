"""
PDFWorld Users App - Views
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import UserProfile
from .serializers import UserProfileSerializer, UserSerializer


@api_view(['GET', 'PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def user_profile(request):
    """
    Get or update user profile.
    
    GET /api/users/profile/
    PUT /api/users/profile/
    PATCH /api/users/profile/
    """
    user = request.user
    
    # Ensure profile exists
    profile, created = UserProfile.objects.get_or_create(user=user)
    
    if request.method == 'GET':
        serializer = UserSerializer(user)
        return Response(serializer.data)
    
    # Update profile
    serializer = UserProfileSerializer(profile, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(UserSerializer(user).data)
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def user_plan_limits(request):
    """
    Get user's plan limits.
    
    GET /api/users/plan-limits/
    """
    user = request.user
    profile = getattr(user, 'profile', None)
    plan = profile.plan if profile else 'free'
    limits = UserProfile.get_plan_limits(plan)
    
    return Response({
        'plan': plan,
        'limits': limits,
    })
