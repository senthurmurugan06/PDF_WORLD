"""
PDFWorld API Security - Views

Admin security dashboard, abuse controls, and security endpoints.
"""

import logging
from datetime import timedelta

from django.contrib.auth.models import User
from django.db.models import Count, Q
from django.http import JsonResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .models import AbuseBlock, IdempotencyKey, SecurityEvent
from .services import (
    BlockService,
    IdempotencyService,
    SecurityLogger,
    abuse_detector,
    block_service,
)

logger = logging.getLogger('security')


@api_view(['GET'])
@permission_classes([IsAdminUser])
def security_events(request):
    """List recent security events"""
    events = SecurityEvent.objects.all()[:50]
    return Response({
        'events': [{
            'id': str(e.id),
            'type': e.event_type,
            'severity': e.severity,
            'user_id': e.user_id,
            'ip_address': e.ip_address,
            'endpoint': e.endpoint,
            'method': e.method,
            'result': e.result,
            'detail': e.detail,
            'created_at': e.created_at.isoformat(),
        } for e in events],
        'total': SecurityEvent.objects.count(),
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def security_stats(request):
    """Security event statistics"""
    now = timezone.now()
    last_hour = now - timedelta(hours=1)
    last_day = now - timedelta(days=1)

    stats = {
        'total_events': SecurityEvent.objects.count(),
        'last_hour': SecurityEvent.objects.filter(created_at__gte=last_hour).count(),
        'last_day': SecurityEvent.objects.filter(created_at__gte=last_day).count(),
        'by_type': {},
        'by_severity': {},
        'top_ips': [],
        'top_users': [],
    }

    for etype, _ in SecurityEvent.EventType.choices:
        count = SecurityEvent.objects.filter(
            event_type=etype, created_at__gte=last_day
        ).count()
        if count > 0:
            stats['by_type'][etype] = count

    for sev, _ in SecurityEvent.Severity.choices:
        count = SecurityEvent.objects.filter(
            severity=sev, created_at__gte=last_day
        ).count()
        stats['by_severity'][sev] = count

    top_ips = SecurityEvent.objects.filter(
        created_at__gte=last_day,
        ip_address__isnull=False,
    ).values('ip_address').annotate(count=Count('id')).order_by('-count')[:10]
    stats['top_ips'] = list(top_ips)

    top_users = SecurityEvent.objects.filter(
        created_at__gte=last_day,
        user__isnull=False,
    ).values('user_id').annotate(count=Count('id')).order_by('-count')[:10]
    stats['top_users'] = list(top_users)

    return Response(stats)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def active_blocks(request):
    """List active abuse blocks"""
    now = timezone.now()
    blocks = AbuseBlock.objects.filter(
        is_active=True
    ).filter(
        Q(permanent=True) | Q(expires_at__gt=now)
    )[:50]

    return Response({
        'blocks': [{
            'id': str(b.id),
            'type': b.block_type,
            'reason': b.reason,
            'ip_address': b.ip_address,
            'user_id': b.user_id,
            'permanent': b.permanent,
            'expires_at': b.expires_at.isoformat() if b.expires_at else None,
            'created_at': b.created_at.isoformat(),
        } for b in blocks],
        'total': blocks.count(),
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def create_block(request):
    """Create an abuse block"""
    block_type = request.data.get('block_type', 'IP')
    reason = request.data.get('reason', 'ADMIN_ABUSE')
    ip_address = request.data.get('ip_address')
    user_id = request.data.get('user_id')
    permanent = request.data.get('permanent', False)
    duration_minutes = request.data.get('duration_minutes', 60)
    notes = request.data.get('notes', '')

    block_user = None
    if user_id:
        try:
            block_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

    block = AbuseBlock.objects.create(
        block_type=block_type,
        reason=reason,
        ip_address=ip_address,
        user=block_user,
        permanent=permanent,
        expires_at=None if permanent else timezone.now() + timedelta(minutes=duration_minutes),
        notes=notes,
        created_by=request.user,
    )

    SecurityLogger.log_event(
        event_type=SecurityEvent.EventType.SECURITY_BLOCK,
        severity=SecurityEvent.Severity.HIGH,
        user=request.user,
        request=request,
        detail={'block_id': str(block.id), 'target': ip_address or user_id, 'reason': reason},
        result='BLOCK_CREATED',
    )

    return Response({
        'block_id': str(block.id),
        'status': 'created',
    }, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsAdminUser])
def remove_block(request, block_id):
    """Remove an abuse block"""
    try:
        block = AbuseBlock.objects.get(id=block_id)
        block.is_active = False
        block.save()

        SecurityLogger.log_event(
            event_type=SecurityEvent.EventType.SECURITY_BLOCK,
            severity=SecurityEvent.Severity.MEDIUM,
            user=request.user,
            request=request,
            detail={'block_id': str(block.id), 'action': 'removed'},
            result='BLOCK_REMOVED',
        )

        return Response({'status': 'removed'})
    except AbuseBlock.DoesNotExist:
        return Response({'error': 'Block not found'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def quota_usage(request):
    """View quota usage for all users"""
    from django.db.models import Sum
    from apps.usage.models import UserUsage

    today = timezone.now().date()
    users = User.objects.filter(is_active=True).select_related('profile')[:50]

    usage_data = []
    for user in users:
        daily = UserUsage.objects.filter(user=user, date=today).first()
        profile = getattr(user, 'profile', None)
        plan = profile.plan if profile else 'free'

        usage_data.append({
            'user_id': user.id,
            'username': user.username,
            'plan': plan,
            'daily_conversions': daily.conversions_count if daily else 0,
            'daily_failures': daily.conversion_failures if daily else 0,
            'storage_used': daily.storage_used_bytes if daily else 0,
        })

    return Response({
        'date': today.isoformat(),
        'users': usage_data,
        'total_users': User.objects.filter(is_active=True).count(),
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def security_health(request):
    """Security system health check"""
    from apps.usage.rate_limiter import check_redis_health

    redis_healthy, redis_msg = check_redis_health()
    active_blocks = AbuseBlock.objects.filter(is_active=True).count()
    recent_events = SecurityEvent.objects.filter(
        created_at__gte=timezone.now() - timedelta(hours=1)
    ).count()

    return Response({
        'redis': {'healthy': redis_healthy, 'message': redis_msg},
        'active_blocks': active_blocks,
        'recent_events_1h': recent_events,
        'status': 'healthy' if redis_healthy else 'degraded',
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def cleanup_expired(request):
    """Manually trigger cleanup of expired blocks and keys"""
    block_service.cleanup_expired()
    idempotency_service.cleanup_expired()

    return Response({'status': 'cleanup_complete'})
