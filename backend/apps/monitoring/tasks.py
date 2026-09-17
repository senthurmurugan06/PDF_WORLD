"""
PDFWorld Monitoring - Celery Tasks

Periodic monitoring tasks for health, alerts, and stuck jobs.
"""

import time
import logging
import os
from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger('monitoring')


@shared_task(name='apps.monitoring.tasks.check_stuck_jobs')
def check_stuck_jobs():
    """
    Detect jobs stuck in non-terminal states.
    
    Thresholds (configurable via env vars):
    - QUEUED > STUCK_QUEUED_THRESHOLD_MINUTES (default: 10)
    - PROCESSING > STUCK_PROCESSING_THRESHOLD_MINUTES (default: 30)
    """
    from apps.jobs.models import Job
    from .models import AlertRecord

    queued_threshold = int(os.getenv('STUCK_QUEUED_THRESHOLD_MINUTES', '10'))
    processing_threshold = int(os.getenv('STUCK_PROCESSING_THRESHOLD_MINUTES', '30'))

    now = timezone.now()

    # Check stuck queued jobs
    stuck_queued = Job.objects.filter(
        status=Job.Status.QUEUED,
        created_at__lt=now - timedelta(minutes=queued_threshold),
    )

    for job in stuck_queued:
        AlertRecord.objects.get_or_create(
            alert_type=AlertRecord.AlertType.STUCK_JOBS,
            severity=AlertRecord.Severity.WARNING,
            resolved=False,
            defaults={
                'message': f'Job {job.id} stuck in QUEUED for {queued_threshold}+ minutes',
                'details': {
                    'job_id': str(job.id),
                    'job_type': job.job_type,
                    'user_id': job.user_id,
                    'created_at': job.created_at.isoformat(),
                },
            },
        )
        logger.warning('STUCK_JOB_QUEUED', extra={
            'job_id': str(job.id),
            'queue_time_minutes': (now - job.created_at).total_seconds() / 60,
        })

    # Check stuck processing jobs
    stuck_processing = Job.objects.filter(
        status=Job.Status.PROCESSING,
        started_at__lt=now - timedelta(minutes=processing_threshold),
    )

    for job in stuck_processing:
        AlertRecord.objects.get_or_create(
            alert_type=AlertRecord.AlertType.STUCK_JOBS,
            severity=AlertRecord.Severity.WARNING,
            resolved=False,
            defaults={
                'message': f'Job {job.id} stuck in PROCESSING for {processing_threshold}+ minutes',
                'details': {
                    'job_id': str(job.id),
                    'job_type': job.job_type,
                    'user_id': job.user_id,
                    'celery_task_id': job.celery_task_id,
                    'started_at': job.started_at.isoformat() if job.started_at else None,
                },
            },
        )
        logger.warning('STUCK_JOB_PROCESSING', extra={
            'job_id': str(job.id),
            'processing_time_minutes': (now - job.started_at).total_seconds() / 60 if job.started_at else 0,
        })

    return {
        'stuck_queued': stuck_queued.count(),
        'stuck_processing': stuck_processing.count(),
    }


@shared_task(name='apps.monitoring.tasks.check_conversion_failure_rate')
def check_conversion_failure_rate():
    """
    Detect abnormal conversion failure rates.
    
    Checks failure rate over the last hour.
    Alert if failure rate > FAILURE_RATE_THRESHOLD (default: 20%).
    """
    from apps.jobs.models import Job
    from .models import AlertRecord

    threshold = float(os.getenv('FAILURE_RATE_THRESHOLD', '0.20'))
    lookback_minutes = int(os.getenv('FAILURE_RATE_LOOKBACK_MINUTES', '60'))

    cutoff = timezone.now() - timedelta(minutes=lookback_minutes)

    total = Job.objects.filter(created_at__gte=cutoff).count()
    failed = Job.objects.filter(
        created_at__gte=cutoff,
        status=Job.Status.FAILED,
    ).count()

    if total > 10:  # Only alert if enough data
        failure_rate = failed / total
        if failure_rate > threshold:
            AlertRecord.objects.get_or_create(
                alert_type=AlertRecord.AlertType.HIGH_CONVERSION_FAILURE_RATE,
                severity=AlertRecord.Severity.WARNING,
                resolved=False,
                defaults={
                    'message': f'Conversion failure rate {failure_rate:.1%} exceeds threshold {threshold:.1%} (last {lookback_minutes}min)',
                    'details': {
                        'total': total,
                        'failed': failed,
                        'failure_rate': failure_rate,
                        'threshold': threshold,
                        'lookback_minutes': lookback_minutes,
                    },
                },
            )
            logger.warning('HIGH_FAILURE_RATE', extra={
                'failure_rate': failure_rate,
                'threshold': threshold,
                'total': total,
                'failed': failed,
            })

    return {
        'total': total,
        'failed': failed,
        'failure_rate': failed / total if total > 0 else 0,
    }


@shared_task(name='apps.monitoring.tasks.check_worker_health')
def check_worker_health():
    """
    Detect Celery worker disappearance.
    """
    from .models import AlertRecord, SystemEvent

    try:
        from config.celery import app
        inspect = app.control.inspect(timeout=5)
        ping = inspect.ping() or {}

        if len(ping) == 0:
            AlertRecord.objects.get_or_create(
                alert_type=AlertRecord.AlertType.NO_CELERY_WORKERS,
                severity=AlertRecord.Severity.CRITICAL,
                resolved=False,
                defaults={
                    'message': 'No Celery workers responding',
                    'details': {},
                },
            )
            SystemEvent.objects.create(
                event_type=SystemEvent.EventType.WORKER_OFFLINE,
                message='All Celery workers offline',
                severity='CRITICAL',
            )
            logger.critical('NO_CELERY_WORKERS')
        else:
            SystemEvent.objects.create(
                event_type=SystemEvent.EventType.WORKER_ONLINE,
                message=f'{len(ping)} Celery worker(s) online',
                severity='INFO',
                details={'workers': list(ping.keys())},
            )

        return {'worker_count': len(ping)}

    except Exception as e:
        logger.error(f'Worker health check failed: {e}')
        return {'error': str(e)[:200]}


@shared_task(name='apps.monitoring.tasks.check_system_resources')
def check_system_resources():
    """
    Monitor disk space and memory usage.
    """
    from .models import AlertRecord, SystemEvent
    import shutil

    # Disk check
    try:
        total, used, free = shutil.disk_usage('/')
        usage_pct = (used / total) * 100

        if usage_pct > 95:
            AlertRecord.objects.get_or_create(
                alert_type=AlertRecord.AlertType.LOW_DISK_SPACE,
                severity=AlertRecord.Severity.CRITICAL,
                resolved=False,
                defaults={
                    'message': f'Disk usage critical: {usage_pct:.1f}% used',
                    'details': {
                        'total_bytes': total,
                        'used_bytes': used,
                        'free_bytes': free,
                        'usage_pct': usage_pct,
                    },
                },
            )
            logger.critical('DISK_CRITICAL', extra={'usage_pct': usage_pct})
        elif usage_pct > 85:
            AlertRecord.objects.get_or_create(
                alert_type=AlertRecord.AlertType.LOW_DISK_SPACE,
                severity=AlertRecord.Severity.WARNING,
                resolved=False,
                defaults={
                    'message': f'Disk usage warning: {usage_pct:.1f}% used',
                    'details': {
                        'total_bytes': total,
                        'used_bytes': used,
                        'free_bytes': free,
                        'usage_pct': usage_pct,
                    },
                },
            )
            logger.warning('DISK_WARNING', extra={'usage_pct': usage_pct})
    except Exception as e:
        logger.error(f'Disk check failed: {e}')

    # Memory check
    try:
        import psutil
        mem = psutil.virtual_memory()
        if mem.percent > 90:
            AlertRecord.objects.get_or_create(
                alert_type=AlertRecord.AlertType.HIGH_MEMORY,
                severity=AlertRecord.Severity.CRITICAL,
                resolved=False,
                defaults={
                    'message': f'Memory usage critical: {mem.percent}%',
                    'details': {
                        'total_bytes': mem.total,
                        'used_bytes': mem.used,
                        'available_bytes': mem.available,
                        'usage_pct': mem.percent,
                    },
                },
            )
            logger.critical('MEMORY_CRITICAL', extra={'usage_pct': mem.percent})
        elif mem.percent > 80:
            AlertRecord.objects.get_or_create(
                alert_type=AlertRecord.AlertType.HIGH_MEMORY,
                severity=AlertRecord.Severity.WARNING,
                resolved=False,
                defaults={
                    'message': f'Memory usage warning: {mem.percent}%',
                    'details': {
                        'total_bytes': mem.total,
                        'used_bytes': mem.used,
                        'usage_pct': mem.percent,
                    },
                },
            )
            logger.warning('MEMORY_WARNING', extra={'usage_pct': mem.percent})
    except ImportError:
        pass

    return {'status': 'checked'}


@shared_task(name='apps.monitoring.tasks.cleanup_old_alerts')
def cleanup_old_alerts():
    """Clean up resolved alerts older than 30 days"""
    from .models import AlertRecord

    cutoff = timezone.now() - timedelta(days=30)
    deleted, _ = AlertRecord.objects.filter(
        resolved=True,
        resolved_at__lt=cutoff,
    ).delete()

    logger.info(f'Cleaned up {deleted} old alerts')
    return {'deleted': deleted}
