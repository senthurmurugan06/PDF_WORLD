"""
PDFWorld Disaster Recovery - Views

Backup management, recovery drills, chaos testing, and incident management.
"""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .backup_service import BackupService
from .chaos_testing import ChaosTestConfig, ChaosTester
from .models import BackupRecord, ChecksumVerification, IncidentRecord, RecoveryDrill
from .recovery_service import RecoveryService


@api_view(['POST'])
@permission_classes([IsAdminUser])
def backup_database(request):
    """Trigger full database backup"""
    try:
        record = BackupService.backup_database_full()
        return Response({
            'backup_id': str(record.id),
            'status': record.status,
            'size_bytes': record.size_bytes,
            'checksum': record.checksum_sha256,
            'duration_seconds': record.duration_seconds,
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAdminUser])
def backup_configuration(request):
    """Backup configuration files"""
    try:
        record = BackupService.backup_configuration()
        return Response({
            'backup_id': str(record.id),
            'status': record.status,
            'size_bytes': record.size_bytes,
            'checksum': record.checksum_sha256,
        }, status=status.HTTP_201_CREATED)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def backup_status(request, backup_id):
    """Get backup status"""
    try:
        record = BackupRecord.objects.get(id=backup_id)
        return Response({
            'backup_id': str(record.id),
            'type': record.backup_type,
            'status': record.status,
            'size_bytes': record.size_bytes,
            'checksum': record.checksum_sha256,
            'encrypted': record.encrypted,
            'error_message': record.error_message,
            'duration_seconds': record.duration_seconds,
            'created_at': record.created_at.isoformat(),
        })
    except BackupRecord.DoesNotExist:
        return Response({'error': 'Backup not found'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def backup_verify(request, backup_id):
    """Verify backup integrity"""
    try:
        record = BackupRecord.objects.get(id=backup_id)
        results = BackupService.verify_backup(record)
        return Response(results)
    except BackupRecord.DoesNotExist:
        return Response({'error': 'Backup not found'}, status=status.HTTP_404_NOT_FOUND)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def backup_list(request):
    """List all backups"""
    backups = BackupRecord.objects.all()[:50]
    return Response({
        'backups': [{
            'id': str(b.id),
            'type': b.backup_type,
            'status': b.status,
            'size_bytes': b.size_bytes,
            'encrypted': b.encrypted,
            'created_at': b.created_at.isoformat(),
            'duration_seconds': b.duration_seconds,
        } for b in backups],
        'total': BackupRecord.objects.count(),
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def backup_summary(request):
    """Get backup summary"""
    return Response(BackupService.get_backup_summary())


@api_view(['POST'])
@permission_classes([IsAdminUser])
def restore_database(request, backup_id):
    """Restore database from backup"""
    try:
        record = BackupRecord.objects.get(id=backup_id)
        success = BackupService.restore_database(record)
        return Response({
            'success': success,
            'backup_id': str(record.id),
        })
    except BackupRecord.DoesNotExist:
        return Response({'error': 'Backup not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAdminUser])
def expire_backups(request):
    """Expire old backups"""
    dry_run = request.data.get('dry_run', True)
    expired = BackupService.expire_old_backups(dry_run=dry_run)
    return Response({
        'expired_count': len(expired),
        'expired_ids': expired,
        'dry_run': dry_run,
    })


# --- Recovery Drills ---

@api_view(['POST'])
@permission_classes([IsAdminUser])
def run_recovery_drill(request):
    """Execute a recovery drill"""
    drill_type = request.data.get('drill_type', 'database_restore')
    backup_id = request.data.get('backup_id')

    drill = RecoveryDrill.objects.create(
        drill_type=drill_type,
        status=RecoveryDrill.Status.RUNNING,
        started_at=timezone.now()
    )

    try:
        if drill_type == 'database_restore' and backup_id:
            backup = BackupRecord.objects.get(id=backup_id)
            results = RecoveryService.execute_full_recovery(backup)
            drill.backup = backup
        elif drill_type == 'worker_recovery':
            results = RecoveryService.recover_failed_workers()
        elif drill_type == 'application_recovery':
            results = RecoveryService.verify_application_health()
        else:
            results = {'error': f'Unsupported drill type: {drill_type}'}

        drill.verification_results = results
        drill.status = RecoveryDrill.Status.PASSED if results.get('success', True) else RecoveryDrill.Status.FAILED
        drill.completed_at = timezone.now()
        drill.duration_seconds = (drill.completed_at - drill.started_at).total_seconds()
        drill.save()

        return Response({
            'drill_id': str(drill.id),
            'status': drill.status,
            'results': results,
            'duration_seconds': drill.duration_seconds,
        })

    except Exception as e:
        drill.status = RecoveryDrill.Status.FAILED
        drill.error_message = str(e)
        drill.completed_at = timezone.now()
        drill.duration_seconds = (drill.completed_at - drill.started_at).total_seconds()
        drill.save()
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def drill_history(request):
    """Get recovery drill history"""
    drills = RecoveryDrill.objects.all()[:20]
    return Response({
        'drills': [{
            'id': str(d.id),
            'type': d.drill_type,
            'status': d.status,
            'duration_seconds': d.duration_seconds,
            'data_integrity_verified': d.data_integrity_verified,
            'created_at': d.created_at.isoformat(),
        } for d in drills],
        'total': RecoveryDrill.objects.count(),
    })


# --- Chaos Testing ---

@api_view(['POST'])
@permission_classes([IsAdminUser])
def run_chaos_test(request):
    """Run a single chaos test"""
    failure_type = request.data.get('failure_type', 'database_connection_loss')
    intensity = request.data.get('intensity', 'low')
    duration = request.data.get('duration_seconds', 30)

    config = ChaosTestConfig(
        failure_type=failure_type,
        duration_seconds=duration,
        intensity=intensity,
    )

    result = ChaosTester.run_chaos_test(config)

    return Response({
        'test_type': failure_type,
        'result': result.to_dict(),
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def run_chaos_suite(request):
    """Run full chaos test suite"""
    intensity = request.data.get('intensity', 'low')
    results = ChaosTester.run_full_chaos_suite(intensity=intensity)
    score = ChaosTester.calculate_resilience_score(results['suite_results'])

    return Response({
        'suite_results': results,
        'resilience_score': score,
    })


# --- Incidents ---

@api_view(['POST'])
@permission_classes([IsAdminUser])
def create_incident(request):
    """Create a security incident"""
    title = request.data.get('title', 'Unknown incident')
    severity = request.data.get('severity', 'MEDIUM')
    components = request.data.get('affected_components', [])

    incident = RecoveryService.handle_security_incident(title, severity, components)

    return Response({
        'incident_id': str(incident.id),
        'severity': incident.severity,
        'status': incident.status,
        'recovery_steps': incident.recovery_steps,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def incident_list(request):
    """List all incidents"""
    incidents = IncidentRecord.objects.all()[:20]
    return Response({
        'incidents': [{
            'id': str(i.id),
            'title': i.title,
            'severity': i.severity,
            'status': i.status,
            'affected_components': i.affected_components,
            'detected_at': i.detected_at.isoformat(),
        } for i in incidents],
        'total': IncidentRecord.objects.count(),
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def rotate_secrets(request):
    """Rotate application secrets"""
    results = RecoveryService.rotate_secrets()
    return Response(results)


# --- Health ---

@api_view(['GET'])
@permission_classes([IsAdminUser])
def dr_health(request):
    """Disaster recovery health check"""
    health = RecoveryService.verify_application_health()
    return Response(health)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def dr_dashboard(request):
    """DR dashboard summary"""
    from django.db.models import Count
    return Response({
        'backups': BackupService.get_backup_summary(),
        'drills': {
            'total': RecoveryDrill.objects.count(),
            'passed': RecoveryDrill.objects.filter(status=RecoveryDrill.Status.PASSED).count(),
            'failed': RecoveryDrill.objects.filter(status=RecoveryDrill.Status.FAILED).count(),
        },
        'incidents': {
            'total': IncidentRecord.objects.count(),
            'open': IncidentRecord.objects.exclude(
                status=IncidentRecord.Status.RESOLVED
            ).count(),
        },
        'verifications': {
            'total': ChecksumVerification.objects.count(),
            'passed': ChecksumVerification.objects.filter(matches=True).count(),
            'failed': ChecksumVerification.objects.filter(matches=False).count(),
        },
    })


# Need timezone import
from django.utils import timezone
