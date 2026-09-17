"""
PDFWorld Conversions App - Views
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.db.models import Q, Count, Avg, Sum
from django.utils import timezone
from datetime import timedelta
import uuid

from .models import ConversionJob, ConversionHistory
from .serializers import (
    ConversionJobSerializer,
    ConversionJobListSerializer,
    ConversionJobCreateSerializer,
    ConversionHistorySerializer,
    ConversionHistoryListSerializer,
)
from apps.usage.throttles import ConversionRateThrottle
from apps.usage.decorators import require_quota, track_api_request
from apps.usage.views import add_rate_limit_headers
from apps.usage.quota_service import quota_service
from apps.usage.rate_limiter import concurrency_tracker, rate_limiter


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def conversion_list(request):
    """
    List user's conversion history with filtering and pagination.
    
    GET /api/conversions/
    
    Query params:
    - page: Page number (default: 1)
    - page_size: Items per page (default: 20, max: 100)
    - status: Filter by status (queued, processing, completed, failed, cancelled)
    - format: Filter by original format
    - search: Search by filename
    - date_from: Filter by start date (YYYY-MM-DD)
    - date_to: Filter by end date (YYYY-MM-DD)
    - engine: Filter by engine
    """
    conversions = ConversionJob.objects.filter(user=request.user)
    
    # Status filter
    status_filter = request.query_params.get('status')
    if status_filter:
        conversions = conversions.filter(status=status_filter)
    
    # Format filter
    format_filter = request.query_params.get('original_format')
    if format_filter:
        conversions = conversions.filter(original_format=format_filter)
    
    # Engine filter
    engine_filter = request.query_params.get('engine')
    if engine_filter:
        conversions = conversions.filter(engine=engine_filter)
    
    # Search filter
    search = request.query_params.get('search')
    if search:
        conversions = conversions.filter(
            Q(original_filename__icontains=search) |
            Q(conversion_id__icontains=search)
        )
    
    # Date filters
    date_from = request.query_params.get('date_from')
    if date_from:
        try:
            date_from = timezone.datetime.strptime(date_from, '%Y-%m-%d').date()
            conversions = conversions.filter(created_at__date__gte=date_from)
        except ValueError:
            pass
    
    date_to = request.query_params.get('date_to')
    if date_to:
        try:
            date_to = timezone.datetime.strptime(date_to, '%Y-%m-%d').date()
            conversions = conversions.filter(created_at__date__lte=date_to)
        except ValueError:
            pass
    
    # Ordering
    ordering = request.query_params.get('ordering', '-created_at')
    allowed_orderings = ['created_at', '-created_at', 'original_filename', '-original_filename', 'status']
    if ordering in allowed_orderings:
        conversions = conversions.order_by(ordering)
    
    # Pagination
    page = int(request.query_params.get('page', 1))
    page_size = min(int(request.query_params.get('page_size', 20)), 100)
    
    start = (page - 1) * page_size
    end = start + page_size
    
    total = conversions.count()
    items = conversions[start:end]
    
    serializer = ConversionJobListSerializer(items, many=True)
    
    return Response({
        'count': total,
        'page': page,
        'page_size': page_size,
        'total_pages': (total + page_size - 1) // page_size,
        'results': serializer.data,
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def conversion_detail(request, conversion_id):
    """
    Get conversion job detail.
    
    GET /api/conversions/:id/
    """
    conversion = get_object_or_404(
        ConversionJob,
        conversion_id=conversion_id,
        user=request.user,
    )
    
    serializer = ConversionJobSerializer(conversion)
    return Response(serializer.data)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def conversion_delete(request, conversion_id):
    """
    Delete conversion job entry.
    
    DELETE /api/conversions/:id/
    """
    conversion = get_object_or_404(
        ConversionJob,
        conversion_id=conversion_id,
        user=request.user,
    )
    
    conversion.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([ConversionRateThrottle])
@require_quota
@add_rate_limit_headers
def conversion_create(request):
    """
    Create a new conversion job.

    POST /api/conversions/create/

    Rate limited per-plan. Quota checked atomically.
    """
    serializer = ConversionJobCreateSerializer(data=request.data)
    if serializer.is_valid():
        # Generate unique conversion ID
        conversion_id = str(uuid.uuid4())

        job = ConversionJob.objects.create(
            user=request.user,
            conversion_id=conversion_id,
            original_filename=serializer.validated_data['original_filename'],
            original_format=serializer.validated_data['original_format'],
            target_format=serializer.validated_data['target_format'],
            file_size=serializer.validated_data['file_size'],
        )

        # Start concurrency tracking
        concurrency_tracker.start_conversion(conversion_id, request.user.id)

        response_serializer = ConversionJobSerializer(job)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def conversion_stats(request):
    """
    Get user's conversion statistics.
    
    GET /api/conversions/stats/
    """
    user = request.user
    
    # Get date range
    days = int(request.query_params.get('days', 30))
    start_date = timezone.now() - timedelta(days=days)
    
    conversions = ConversionJob.objects.filter(
        user=user,
        created_at__gte=start_date
    )
    
    stats = conversions.aggregate(
        total_conversions=Count('id'),
        successful_conversions=Count('id', filter=Q(status='completed')),
        failed_conversions=Count('id', filter=Q(status='failed')),
        total_pages=Sum('page_count'),
        avg_quality=Avg('quality_score'),
        avg_time=Avg('conversion_time_ms'),
    )
    
    # Format breakdown
    format_stats = conversions.values('original_format').annotate(
        count=Count('id')
    ).order_by('-count')
    
    return Response({
        'period_days': days,
        'total_conversions': stats['total_conversions'] or 0,
        'successful_conversions': stats['successful_conversions'] or 0,
        'failed_conversions': stats['failed_conversions'] or 0,
        'total_pages': stats['total_pages'] or 0,
        'avg_quality_score': round(stats['avg_quality'] or 0, 2),
        'avg_conversion_time_ms': round(stats['avg_time'] or 0, 0),
        'format_breakdown': {item['original_format']: item['count'] for item in format_stats},
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def conversion_bulk_delete(request):
    """
    Delete multiple conversion jobs.
    
    POST /api/conversions/bulk-delete/
    Body: { "ids": ["uuid1", "uuid2", ...] }
    """
    ids = request.data.get('ids', [])
    
    if not ids:
        return Response(
            {'error': {'code': 'NO_IDS', 'message': 'No conversion IDs provided'}},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    # Only delete jobs belonging to this user
    deleted_count = ConversionJob.objects.filter(
        user=request.user,
        conversion_id__in=ids
    ).delete()[0]
    
    return Response({
        'deleted': deleted_count,
        'requested': len(ids),
    })
