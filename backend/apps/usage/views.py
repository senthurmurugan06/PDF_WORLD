"""
PDFWorld Usage App - Views

Views with rate limit headers and API request tracking.
"""

import functools
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.utils import timezone
from django.db.models import Sum
from datetime import timedelta
from .models import UserUsage, UsageLimit, UsageRecord
from .serializers import (
    UserUsageSerializer,
    UsageLimitSerializer,
    UsageSummarySerializer,
)
from .throttles import RedisRateThrottle
from .quota_service import quota_service
import logging

logger = logging.getLogger('usage')


def add_rate_limit_headers(view_func):
    """Decorator that adds X-RateLimit-* headers to DRF responses."""
    @functools.wraps(view_func)
    def wrapper(request, *args, **kwargs):
        response = view_func(request, *args, **kwargs)
        # Read throttle info stored by RedisRateThrottle.allow_request()
        throttle_info = getattr(request, '_throttle_info', {})
        if throttle_info:
            # Use the first available scope's info
            for scope, info in throttle_info.items():
                response['X-RateLimit-Limit'] = info['limit']
                response['X-RateLimit-Remaining'] = info['remaining']
                response['X-RateLimit-Reset'] = info['reset']
                break
        return response
    return wrapper


@api_view(['GET'])
@permission_classes([IsAuthenticated])
@throttle_classes([RedisRateThrottle])
@add_rate_limit_headers
def usage_summary(request):
    """
    Get comprehensive usage summary.

    GET /api/usage/

    Returns plan, daily/monthly used/limit/remaining,
    storage used/limit, concurrent used/limit.
    Includes X-RateLimit-* headers.
    """
    user = request.user

    # Track API request
    try:
        quota_service.increment_api_request(user)
    except Exception as e:
        logger.warning(f'Failed to track API request: {e}')

    summary = quota_service.get_usage_summary(user)
    return Response(summary)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def usage_history(request):
    """
    Get user's usage history.

    GET /api/usage/history/
    """
    user = request.user

    days = int(request.query_params.get('days', 30))
    start_date = timezone.now().date() - timedelta(days=days)

    usage = UserUsage.objects.filter(
        user=user,
        date__gte=start_date,
    ).order_by('-date')

    serializer = UserUsageSerializer(usage, many=True)

    return Response({
        'days': days,
        'results': serializer.data,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def usage_limits(request):
    """
    Get user's plan limits.

    GET /api/usage/limits/
    """
    user = request.user
    profile = getattr(user, 'profile', None)
    plan = profile.plan if profile else 'free'
    limits = UsageLimit.get_for_plan(plan)

    return Response({
        'plan': plan,
        'limits': UsageLimitSerializer(limits).data,
    })
