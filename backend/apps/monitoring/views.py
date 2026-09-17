"""
PDFWorld Monitoring - Views

Health checks, metrics, and admin monitoring endpoints.
"""

import logging
import time
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from django.db.models import Count, Avg, Sum, Q
from django.utils import timezone
from datetime import timedelta

from .health_checks import (
    check_database, check_redis, check_celery, check_libreoffice,
    check_storage, check_disk_space, check_memory,
    get_deep_health, get_readiness, get_liveness, HealthStatus,
)
from .metrics import metrics
from .models import AuditLog, AlertRecord, SystemEvent
from apps.billing.models import Subscription, WebhookEvent, BillingAuditLog
from apps.jobs.models import Job

logger = logging.getLogger('monitoring')


# -----------------------------------------------------------
# Health Check Endpoints
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([])
def health_check(request):
    """
    Basic health check.
    GET /api/health/
    """
    db = check_database()
    overall = HealthStatus.HEALTHY if db['status'] == HealthStatus.HEALTHY else HealthStatus.UNHEALTHY

    return Response({
        'status': overall,
        'service': 'pdfworld-api',
        'timestamp': timezone.now().isoformat(),
        'checks': {
            'database': db,
        },
    })


@api_view(['GET'])
@permission_classes([])
def health_deep(request):
    """
    Deep health check - all components.
    GET /api/health/deep/
    """
    result = get_deep_health()
    return Response(result)


@api_view(['GET'])
@permission_classes([])
def health_ready(request):
    """
    Readiness check - for load balancers / K8s.
    GET /api/health/ready/
    """
    result = get_readiness()
    status_code = 200 if result['status'] == 'ready' else 503
    return Response(result, status=status_code)


@api_view(['GET'])
@permission_classes([])
def health_live(request):
    """
    Liveness check - process alive.
    GET /api/health/live/
    """
    result = get_liveness()
    return Response(result)


# -----------------------------------------------------------
# Prometheus Metrics
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([])
def metrics_export(request):
    """
    Export metrics in Prometheus text format.
    GET /api/metrics/
    """
    from django.http import HttpResponse

    # Update runtime metrics
    _update_runtime_metrics()

    prometheus_text = metrics.get_prometheus_format()
    return HttpResponse(
        prometheus_text,
        content_type='text/plain; version=0.0.4; charset=utf-8',
    )


@api_view(['GET'])
@permission_classes([])
def metrics_json(request):
    """
    Export metrics in JSON format.
    GET /api/metrics/json/
    """
    _update_runtime_metrics()
    return Response(metrics.get_all_metrics())


def _update_runtime_metrics():
    """Update gauges with current runtime values"""
    import os
    try:
        import psutil
        proc = psutil.Process(os.getpid())
        mem_info = proc.memory_info()
        metrics.set_gauge('process_memory_rss_bytes', mem_info.rss)
        metrics.set_gauge('process_memory_vms_bytes', mem_info.vms)
        cpu_pct = proc.cpu_percent(interval=0.1)
        metrics.set_gauge('process_cpu_percent', cpu_pct)
    except ImportError:
        pass

    # Queue depths from Redis
    try:
        import redis
        from django.conf import settings
        url = getattr(settings, 'REDIS_URL', os.getenv('REDIS_URL', 'redis://localhost:6379'))
        client = redis.from_url(url, socket_timeout=2)
        for queue in ['default', 'conversion', 'pdf', 'office', 'ocr']:
            depth = client.llen(queue)
            metrics.record_queue_depth(queue, depth)
    except Exception:
        pass


# -----------------------------------------------------------
# Admin Monitoring API
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_health(request):
    """
    Admin: System health overview.
    GET /api/admin/health/
    """
    result = get_deep_health()
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_metrics(request):
    """
    Admin: All system metrics.
    GET /api/admin/metrics/
    """
    _update_runtime_metrics()
    return Response(metrics.get_all_metrics())


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_jobs(request):
    """
    Admin: Job monitoring summary.
    GET /api/admin/jobs/
    """
    from apps.jobs.models import Job

    now = timezone.now()
    last_hour = now - timedelta(hours=1)
    last_day = now - timedelta(days=1)

    stats = {
        'total': Job.objects.count(),
        'by_status': dict(
            Job.objects.values_list('status').annotate(count=Count('id')).values_list('status', 'count')
        ),
        'by_type': dict(
            Job.objects.values_list('job_type').annotate(count=Count('id')).values_list('job_type', 'count')
        ),
        'last_hour': {
            'total': Job.objects.filter(created_at__gte=last_hour).count(),
            'completed': Job.objects.filter(created_at__gte=last_hour, status='COMPLETED').count(),
            'failed': Job.objects.filter(created_at__gte=last_hour, status='FAILED').count(),
        },
        'last_day': {
            'total': Job.objects.filter(created_at__gte=last_day).count(),
            'completed': Job.objects.filter(created_at__gte=last_day, status='COMPLETED').count(),
            'failed': Job.objects.filter(created_at__gte=last_day, status='FAILED').count(),
        },
        'avg_duration_ms': Job.objects.filter(
            status='COMPLETED', conversion_time_ms__isnull=False
        ).aggregate(avg=Avg('conversion_time_ms'))['avg'] or 0,
        'stuck_queued': Job.objects.filter(
            status='QUEUED', created_at__lt=now - timedelta(minutes=10)
        ).count(),
        'stuck_processing': Job.objects.filter(
            status='PROCESSING', started_at__lt=now - timedelta(minutes=30)
        ).count(),
    }

    return Response(stats)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_workers(request):
    """
    Admin: Celery worker status.
    GET /api/admin/workers/
    """
    try:
        from config.celery import app
        inspect = app.control.inspect(timeout=5)
        active = inspect.active() or {}
        stats = inspect.stats() or {}
        ping = inspect.ping() or {}

        workers = []
        for worker_name in ping:
            workers.append({
                'name': worker_name,
                'status': 'online',
                'active_tasks': len(active.get(worker_name, [])),
                'stats': stats.get(worker_name, {}),
            })

        return Response({
            'worker_count': len(workers),
            'workers': workers,
        })
    except Exception as e:
        return Response({
            'worker_count': 0,
            'workers': [],
            'error': str(e)[:200],
        })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_queues(request):
    """
    Admin: Queue depths and status.
    GET /api/admin/queues/
    """
    import os
    try:
        import redis
        from django.conf import settings
        url = getattr(settings, 'REDIS_URL', os.getenv('REDIS_URL', 'redis://localhost:6379'))
        client = redis.from_url(url, socket_timeout=5)

        queues = {}
        for queue_name in ['default', 'conversion', 'pdf', 'office', 'ocr', 'ai', 'heavy']:
            depth = client.llen(queue_name)
            queues[queue_name] = {
                'depth': depth,
                'status': 'overloaded' if depth > 100 else 'high' if depth > 20 else 'normal',
            }

        return Response({
            'queues': queues,
            'total_queued': sum(q['depth'] for q in queues.values()),
        })
    except Exception as e:
        return Response({
            'queues': {},
            'total_queued': 0,
            'error': str(e)[:200],
        })


# -----------------------------------------------------------
# Admin Audit Log
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_audit_log(request):
    """
    Admin: View audit log.
    GET /api/admin/audit-log/
    """
    action_type = request.query_params.get('action_type')
    limit = int(request.query_params.get('limit', 50))

    queryset = AuditLog.objects.all()
    if action_type:
        queryset = queryset.filter(action_type=action_type)

    logs = queryset[:limit]

    return Response({
        'count': queryset.count(),
        'results': [{
            'id': str(log.id),
            'actor': log.actor.username if log.actor else None,
            'action_type': log.action_type,
            'target_type': log.target_type,
            'target_id': log.target_id,
            'description': log.description,
            'result': log.result,
            'request_id': log.request_id,
            'created_at': log.created_at.isoformat(),
        } for log in logs],
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def admin_create_alert(request):
    """
    Admin: Manually create an alert.
    POST /api/admin/alerts/
    """
    alert_type = request.data.get('alert_type')
    severity = request.data.get('severity', 'INFO')
    message = request.data.get('message', '')
    details = request.data.get('details', {})

    if not alert_type or not message:
        return Response(
            {'error': 'alert_type and message required'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    alert = AlertRecord.objects.create(
        alert_type=alert_type,
        severity=severity,
        message=message,
        details=details,
    )

    return Response({
        'id': str(alert.id),
        'status': 'created',
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_alerts(request):
    """
    Admin: View alerts.
    GET /api/admin/alerts/
    """
    resolved = request.query_params.get('resolved')
    severity = request.query_params.get('severity')
    limit = int(request.query_params.get('limit', 50))

    queryset = AlertRecord.objects.all()
    if resolved is not None:
        queryset = queryset.filter(resolved=resolved.lower() == 'true')
    if severity:
        queryset = queryset.filter(severity=severity)

    alerts = queryset[:limit]

    return Response({
        'count': queryset.count(),
        'results': [{
            'id': str(alert.id),
            'alert_type': alert.alert_type,
            'severity': alert.severity,
            'message': alert.message,
            'resolved': alert.resolved,
            'created_at': alert.created_at.isoformat(),
        } for alert in alerts],
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def admin_resolve_alert(request, alert_id):
    """
    Admin: Resolve an alert.
    POST /api/admin/alerts/{id}/resolve/
    """
    try:
        alert = AlertRecord.objects.get(id=alert_id)
        alert.resolve(user=request.user)
        return Response({'status': 'resolved'})
    except AlertRecord.DoesNotExist:
        return Response(
            {'error': 'Alert not found'},
            status=status.HTTP_404_NOT_FOUND,
        )


# -----------------------------------------------------------
# Admin Billing Monitoring
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_billing_monitoring(request):
    """
    Admin: Billing monitoring overview.
    GET /api/admin/billing-monitoring/
    """
    now = timezone.now()
    last_day = now - timedelta(days=1)

    # Total subscriptions by status
    subscriptions_by_status = dict(
        Subscription.objects.values_list('status')
        .annotate(count=Count('id'))
        .values_list('status', 'count')
    )

    # Failed webhooks in last 24h
    failed_webhooks_24h = WebhookEvent.objects.filter(
        status=WebhookEvent.Status.FAILED,
        received_at__gte=last_day,
    ).order_by('-received_at')[:20]

    # Webhook summary
    webhook_summary_24h = dict(
        WebhookEvent.objects.filter(received_at__gte=last_day)
        .values_list('status')
        .annotate(count=Count('id'))
        .values_list('status', 'count')
    )

    # Recent audit log entries
    recent_audit_logs = BillingAuditLog.objects.select_related(
        'user', 'subscription'
    ).order_by('-created_at')[:20]

    # Checkout success/failure counts (last 24h)
    checkout_created_24h = BillingAuditLog.objects.filter(
        action=BillingAuditLog.Action.CHECKOUT_CREATED,
        created_at__gte=last_day,
    ).count()

    checkout_completed_24h = BillingAuditLog.objects.filter(
        action=BillingAuditLog.Action.SUBSCRIPTION_CREATED,
        created_at__gte=last_day,
    ).count()

    checkout_failed_24h = BillingAuditLog.objects.filter(
        action=BillingAuditLog.Action.PAYMENT_FAILED,
        created_at__gte=last_day,
    ).count()

    # Subscription lifecycle counts (last 24h)
    subs_created_24h = BillingAuditLog.objects.filter(
        action=BillingAuditLog.Action.SUBSCRIPTION_CREATED,
        created_at__gte=last_day,
    ).count()

    subs_canceled_24h = BillingAuditLog.objects.filter(
        action=BillingAuditLog.Action.SUBSCRIPTION_CANCELED,
        created_at__gte=last_day,
    ).count()

    return Response({
        'subscriptions_by_status': subscriptions_by_status,
        'total_subscriptions': sum(subscriptions_by_status.values()),
        'webhooks_24h': {
            'summary': webhook_summary_24h,
            'total_failed': failed_webhooks_24h.count(),
            'recent_failed': [{
                'id': str(wh.id),
                'provider': wh.provider,
                'event_type': wh.event_type,
                'error_message': wh.error_message[:200],
                'retry_count': wh.retry_count,
                'received_at': wh.received_at.isoformat(),
            } for wh in failed_webhooks_24h],
        },
        'checkout_24h': {
            'created': checkout_created_24h,
            'completed': checkout_completed_24h,
            'failed': checkout_failed_24h,
            'conversion_rate': (
                round(checkout_completed_24h / checkout_created_24h * 100, 1)
                if checkout_created_24h > 0 else 0
            ),
        },
        'subscription_changes_24h': {
            'created': subs_created_24h,
            'canceled': subs_canceled_24h,
        },
        'recent_audit_logs': [{
            'id': str(entry.id),
            'action': entry.action,
            'user': entry.user.username if entry.user else None,
            'subscription_id': str(entry.subscription_id) if entry.subscription_id else None,
            'detail': entry.detail,
            'ip_address': entry.ip_address,
            'created_at': entry.created_at.isoformat(),
        } for entry in recent_audit_logs],
    })


# -----------------------------------------------------------
# Admin Conversion Metrics
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_conversion_metrics(request):
    """
    Admin: Conversion success/failure breakdown by format.
    GET /api/admin/conversion-metrics/
    """
    target_formats = ['DOCX', 'PPTX', 'XLS', 'XLSX']
    conversion_job_types = [
        'PDF_TO_WORD', 'PDF_TO_EXCEL', 'PDF_TO_PPT',
    ]

    format_stats = {}

    # Per-format stats based on target_format
    for fmt in target_formats:
        jobs = Job.objects.filter(target_format__iexact=fmt)
        total = jobs.count()
        completed = jobs.filter(status='COMPLETED').count()
        failed = jobs.filter(status='FAILED').count()

        avg_latency = jobs.filter(
            status='COMPLETED', conversion_time_ms__isnull=False
        ).aggregate(avg=Avg('conversion_time_ms'))['avg']

        format_stats[fmt] = {
            'total': total,
            'completed': completed,
            'failed': failed,
            'in_progress': jobs.filter(status__in=['QUEUED', 'PROCESSING', 'VALIDATING']).count(),
            'success_rate': round(completed / total * 100, 1) if total > 0 else 0,
            'failure_rate': round(failed / total * 100, 1) if total > 0 else 0,
            'avg_latency_ms': round(avg_latency, 1) if avg_latency else None,
        }

    # Per-job-type stats
    job_type_stats = {}
    for job_type in conversion_job_types:
        jobs = Job.objects.filter(job_type=job_type)
        total = jobs.count()
        completed = jobs.filter(status='COMPLETED').count()
        failed = jobs.filter(status='FAILED').count()

        avg_latency = jobs.filter(
            status='COMPLETED', conversion_time_ms__isnull=False
        ).aggregate(avg=Avg('conversion_time_ms'))['avg']

        job_type_stats[job_type] = {
            'total': total,
            'completed': completed,
            'failed': failed,
            'in_progress': jobs.filter(status__in=['QUEUED', 'PROCESSING', 'VALIDATING']).count(),
            'success_rate': round(completed / total * 100, 1) if total > 0 else 0,
            'failure_rate': round(failed / total * 100, 1) if total > 0 else 0,
            'avg_latency_ms': round(avg_latency, 1) if avg_latency else None,
        }

    # Overall conversion stats
    all_conversions = Job.objects.filter(job_type__in=conversion_job_types)
    total_all = all_conversions.count()
    completed_all = all_conversions.filter(status='COMPLETED').count()
    failed_all = all_conversions.filter(status='FAILED').count()
    overall_avg = all_conversions.filter(
        status='COMPLETED', conversion_time_ms__isnull=False
    ).aggregate(avg=Avg('conversion_time_ms'))['avg']

    # Top error codes
    top_errors = dict(
        all_conversions.filter(status='FAILED')
        .exclude(error_code='')
        .values_list('error_code')
        .annotate(count=Count('id'))
        .order_by('-count')[:10]
    )

    return Response({
        'overall': {
            'total': total_all,
            'completed': completed_all,
            'failed': failed_all,
            'success_rate': round(completed_all / total_all * 100, 1) if total_all > 0 else 0,
            'failure_rate': round(failed_all / total_all * 100, 1) if total_all > 0 else 0,
            'avg_latency_ms': round(overall_avg, 1) if overall_avg else None,
        },
        'by_format': format_stats,
        'by_job_type': job_type_stats,
        'top_errors': top_errors,
    })


# -----------------------------------------------------------
# Admin Job Inspection
# -----------------------------------------------------------

@api_view(['GET'])
@permission_classes([IsAdminUser])
def admin_job_detail(request, job_id):
    """
    Admin: Inspect a specific job.
    GET /api/admin/jobs/{job_id}/
    """
    from apps.jobs.models import Job, JobAuditLog

    try:
        job = Job.objects.get(id=job_id)
    except Job.DoesNotExist:
        return Response(
            {'error': 'Job not found'},
            status=status.HTTP_404_NOT_FOUND,
        )

    audit_logs = JobAuditLog.objects.filter(job=job).order_by('created_at')

    return Response({
        'id': str(job.id),
        'user_id': job.user_id,
        'job_type': job.job_type,
        'status': job.status,
        'progress': job.progress,
        'current_stage': job.current_stage,
        'original_filename': job.original_filename,
        'input_format': job.input_format,
        'target_format': job.target_format,
        'file_size': job.file_size,
        'celery_task_id': job.celery_task_id,
        'retry_count': job.retry_count,
        'engine': job.engine,
        'error_code': job.error_code,
        'error_message': job.error_message,
        'error_details': job.error_details,
        'conversion_time_ms': job.conversion_time_ms,
        'quality_score': job.quality_score,
        'page_count': job.page_count,
        'created_at': job.created_at.isoformat() if job.created_at else None,
        'started_at': job.started_at.isoformat() if job.started_at else None,
        'completed_at': job.completed_at.isoformat() if job.completed_at else None,
        'audit_logs': [{
            'from_status': log.from_status,
            'to_status': log.to_status,
            'message': log.message,
            'created_at': log.created_at.isoformat(),
        } for log in audit_logs],
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def admin_retry_job(request, job_id):
    """
    Admin: Retry a failed job.
    POST /api/admin/jobs/{job_id}/retry/
    """
    from apps.jobs.models import Job, JobAuditLog

    try:
        job = Job.objects.get(id=job_id)
    except Job.DoesNotExist:
        return Response(
            {'error': 'Job not found'},
            status=status.HTTP_404_NOT_FOUND,
        )

    if job.status not in ['FAILED', 'CANCELLED', 'EXPIRED']:
        return Response(
            {'error': f'Cannot retry job in status {job.status}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Reset job for retry
    job.status = Job.Status.QUEUED
    job.progress = 0
    job.current_stage = 'QUEUED'
    job.error_code = ''
    job.error_message = ''
    job.error_details = {}
    job.celery_task_id = ''
    job.retry_count += 1
    job.save()

    # Audit log
    AuditLog.objects.create(
        actor=request.user,
        action_type=AuditLog.ActionType.JOB_RETRY,
        target_type='job',
        target_id=str(job.id),
        description=f'Retried job {job.id} (attempt {job.retry_count})',
        request_id=getattr(request, 'request_id', ''),
        ip_address=request.META.get('REMOTE_ADDR'),
    )

    # Re-queue
    from apps.jobs.service import JobService
    service = JobService()
    service._queue_job(job)

    logger.info('JOB_RETRY', extra={
        'job_id': str(job.id),
        'retry_count': job.retry_count,
        'actor': request.user.username,
    })

    return Response({
        'status': 'queued',
        'retry_count': job.retry_count,
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def admin_cancel_job(request, job_id):
    """
    Admin: Cancel a problematic job.
    POST /api/admin/jobs/{job_id}/cancel/
    """
    from apps.jobs.models import Job

    try:
        job = Job.objects.get(id=job_id)
    except Job.DoesNotExist:
        return Response(
            {'error': 'Job not found'},
            status=status.HTTP_404_NOT_FOUND,
        )

    if job.is_terminal:
        return Response(
            {'error': f'Job already in terminal state {job.status}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    job.mark_cancelled()

    # Audit log
    AuditLog.objects.create(
        actor=request.user,
        action_type=AuditLog.ActionType.JOB_CANCEL,
        target_type='job',
        target_id=str(job.id),
        description=f'Cancelled job {job.id} by admin',
        request_id=getattr(request, 'request_id', ''),
        ip_address=request.META.get('REMOTE_ADDR'),
    )

    logger.info('ADMIN_JOB_CANCEL', extra={
        'job_id': str(job.id),
        'actor': request.user.username,
    })

    return Response({'status': 'cancelled'})
