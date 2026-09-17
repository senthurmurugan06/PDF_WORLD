"""
PDFWorld Dashboard App - Views
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.db.models import Count, Sum, Avg, Q
from django.utils import timezone
from datetime import timedelta

from apps.conversions.models import ConversionJob
from apps.usage.models import UserUsage, UsageLimit
from apps.users.models import UserProfile
from apps.conversions.serializers import ConversionJobListSerializer
from apps.files.services import FileService


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_summary(request):
    """
    Get dashboard summary with conversion statistics.
    
    GET /api/dashboard/
    
    Returns:
    - total_conversions
    - successful_conversions
    - failed_conversions
    - DOCX count
    - PPTX count
    - XLS count
    - XLSX count
    - PDF conversion count
    - total pages processed
    - average conversion time
    - recent conversions
    - usage information
    - user profile
    """
    user = request.user
    
    # Get or create profile
    profile, _ = UserProfile.objects.get_or_create(user=user)
    
    # Get all conversions for this user
    conversions = ConversionJob.objects.filter(user=user)
    
    # Overall stats
    stats = conversions.aggregate(
        total_conversions=Count('id'),
        successful_conversions=Count('id', filter=Q(status='completed')),
        failed_conversions=Count('id', filter=Q(status='failed')),
        total_pages=Sum('page_count'),
        avg_time_ms=Avg('conversion_time_ms'),
    )
    
    # Format-specific counts
    format_counts = conversions.values('original_format').annotate(
        count=Count('id')
    )
    format_map = {item['original_format']: item['count'] for item in format_counts}
    
    # PDF conversions (any format to PDF)
    pdf_conversions = conversions.filter(target_format='pdf').count()
    
    # Get today's usage
    today = timezone.now().date()
    today_usage, _ = UserUsage.objects.get_or_create(user=user, date=today)
    
    # Get usage limits
    limits = UsageLimit.get_for_plan(profile.plan)
    
    # Get recent conversions (last 10)
    recent_conversions = conversions.order_by('-created_at')[:10]
    recent_serializer = ConversionJobListSerializer(recent_conversions, many=True)
    
    # Calculate time saved (2 min per successful conversion)
    successful_count = stats['successful_conversions'] or 0
    time_saved_minutes = successful_count * 2

    # Storage usage (Task 13)
    try:
        file_service = FileService()
        storage = file_service.get_storage_usage(user)
    except Exception:
        storage = {
            'total_bytes': 0, 'file_count': 0,
            'input_size': 0, 'output_size': 0, 'expiring_files': 0,
        }

    return Response({
        'user': {
            'id': user.id,
            'email': user.email,
            'display_name': profile.display_name or user.email.split('@')[0],
            'avatar_url': profile.avatar_url,
            'plan': profile.plan,
            'created_at': user.date_joined,
        },
        'conversions': {
            'total': stats['total_conversions'] or 0,
            'successful': successful_count,
            'failed': stats['failed_conversions'] or 0,
            'total_pages': stats['total_pages'] or 0,
            'avg_time_ms': round(stats['avg_time_ms'] or 0, 0),
            'pdf_conversions': pdf_conversions,
            'format_breakdown': {
                'docx': format_map.get('docx', 0),
                'pptx': format_map.get('pptx', 0),
                'xls': format_map.get('xls', 0),
                'xlsx': format_map.get('xlsx', 0),
                'pdf': format_map.get('pdf', 0),
            },
        },
        'usage': {
            'today': {
                'conversions_count': today_usage.conversions_count,
                'total_input_bytes': today_usage.total_input_bytes,
                'total_output_bytes': today_usage.total_output_bytes,
            },
            'limits': {
                'max_daily_conversions': limits.max_daily_conversions,
                'max_file_size_bytes': limits.max_file_size_bytes,
                'max_concurrent_jobs': limits.max_concurrent_jobs,
                'remaining_today': max(0, limits.max_daily_conversions - today_usage.conversions_count),
            },
        },
        'recent_conversions': recent_serializer.data,
        'time_saved': {
            'minutes': time_saved_minutes,
            'hours': round(time_saved_minutes / 60, 1),
        },
        'storage': {
            'total_bytes': storage['total_bytes'],
            'file_count': storage['file_count'],
            'input_size': storage['input_size'],
            'output_size': storage['output_size'],
            'expiring_files': storage['expiring_files'],
        },
    })
