"""
PDFWorld Disaster Recovery - Recovery Service

Data corruption detection, accidental deletion recovery, security incident recovery.
"""

import hashlib
import json
import os
import shutil
import time
from datetime import timedelta
from pathlib import Path
from typing import Optional

from django.conf import settings
from django.db import connection
from django.utils import timezone

from .models import (
    BackupRecord,
    ChecksumVerification,
    IncidentRecord,
    RecoveryDrill,
)


class RecoveryService:
    """Handles recovery operations and incident response"""

    CORRUPTION_THRESHOLD = 0.1  # 10% corruption triggers alert

    # --- Data Corruption Detection ---

    @classmethod
    def detect_data_corruption(cls, backup_record: BackupRecord) -> dict:
        """Check backup for corruption"""
        results = {
            'corrupted': False,
            'corruption_detected': [],
            'files_checked': 0,
            'files_corrupted': 0,
        }

        backup_path = Path(backup_record.storage_path)
        if not backup_path.exists():
            results['corrupted'] = True
            results['corruption_detected'].append('Backup file missing')
            return results

        try:
            # Check gzip integrity
            import gzip
            with gzip.open(backup_path, 'rb') as f:
                data = f.read()
                results['files_checked'] = 1

            # Verify JSON data if dumpdata format
            try:
                decoded = json.loads(data.decode('utf-8'))
                if isinstance(decoded, list):
                    results['checksum_valid'] = True
            except (json.JSONDecodeError, UnicodeDecodeError):
                pass

            # Verify checksum
            actual_checksum = cls._compute_checksum(backup_path)
            expected_checksum = backup_record.checksum_sha256

            if expected_checksum and actual_checksum != expected_checksum:
                results['corrupted'] = True
                results['files_corrupted'] = 1
                results['corruption_detected'].append(
                    f'Checksum mismatch: expected {expected_checksum}, got {actual_checksum}'
                )

        except Exception as e:
            results['corrupted'] = True
            results['corruption_detected'].append(str(e))

        return results

    @classmethod
    def _compute_checksum(cls, file_path: Path) -> str:
        """Compute SHA-256 checksum"""
        sha256 = hashlib.sha256()
        with open(file_path, 'rb') as f:
            for chunk in iter(lambda: f.read(8192), b''):
                sha256.update(chunk)
        return sha256.hexdigest()

    # --- Accidental Deletion Recovery ---

    @classmethod
    def recover_deleted_record(cls, model_class, record_id) -> dict:
        """Recover a soft-deleted record"""
        results = {
            'recovered': False,
            'record_id': str(record_id),
            'model': model_class.__name__,
        }

        try:
            record = model_class.objects.get(id=record_id)
            if hasattr(record, 'is_deleted'):
                record.is_deleted = False
                record.deleted_at = None
                record.save()
                results['recovered'] = True
            else:
                results['error'] = 'Model does not support soft delete'
        except model_class.DoesNotExist:
            results['error'] = 'Record not found'
        except Exception as e:
            results['error'] = str(e)

        return results

    @classmethod
    def recover_bulk_deletion(cls, model_class, filters: dict,
                               backup_record: BackupRecord) -> dict:
        """Recover multiple records from backup"""
        results = {
            'recovered_count': 0,
            'errors': [],
            'backup_id': str(backup_record.id),
        }

        try:
            backup_path = Path(backup_record.storage_path)
            import gzip
            with gzip.open(backup_path, 'rb') as f:
                data = json.loads(f.read().decode('utf-8'))

            # Filter objects by model type
            model_name = model_class._meta.label
            matching = [
                obj for obj in data
                if obj.get('model') == model_name.lower()
            ]

            for obj_data in matching:
                try:
                    fields = obj_data.get('fields', {})
                    pk = obj_data.get('pk')
                    if pk and not model_class.objects.filter(id=pk).exists():
                        obj_data['fields']['id'] = pk
                        model_class.objects.create(**fields)
                        results['recovered_count'] += 1
                except Exception as e:
                    results['errors'].append(str(e)[:200])

        except Exception as e:
            results['errors'].append(str(e)[:500])

        return results

    # --- Security Incident Recovery ---

    @classmethod
    def handle_security_incident(cls, title: str, severity: str,
                                  affected_components: list) -> IncidentRecord:
        """Create and begin handling a security incident"""
        incident = IncidentRecord.objects.create(
            title=title,
            severity=severity,
            affected_components=affected_components,
            status=IncidentRecord.Status.DETECTED
        )

        recovery_steps = cls._get_incident_recovery_steps(severity)
        incident.recovery_steps = recovery_steps
        incident.save()

        return incident

    @classmethod
    def _get_incident_recovery_steps(cls, severity: str) -> list:
        """Get recovery steps based on severity"""
        base_steps = [
            'Identify affected components',
            'Contain the incident',
            'Assess data exposure',
            'Notify affected users',
        ]

        if severity == 'CRITICAL':
            base_steps.extend([
                'Rotate all secrets and tokens',
                'Force password reset for affected users',
                'Enable enhanced logging',
                'Conduct full security audit',
            ])
        elif severity == 'HIGH':
            base_steps.extend([
                'Rotate compromised credentials',
                'Review access logs',
                'Update security policies',
            ])
        elif severity == 'MEDIUM':
            base_steps.extend([
                'Review access patterns',
                'Update security documentation',
            ])

        base_steps.append('Document root cause and resolution')
        return base_steps

    @classmethod
    def rotate_secrets(cls) -> dict:
        """Rotate application secrets (documentation/simulation)"""
        secrets_rotated = []

        secret_keys = [
            'DJANGO_SECRET_KEY',
            'SUPABASE_SERVICE_ROLE_KEY',
            'SUPABASE_ANON_KEY',
            'CELERY_BROKER_URL',
        ]

        for key in secret_keys:
            if os.environ.get(key):
                secrets_rotated.append(key)

        return {
            'secrets_rotated': secrets_rotated,
            'total': len(secrets_rotated),
            'timestamp': timezone.now().isoformat(),
            'note': 'Secret rotation must be performed manually in production'
        }

    # --- Incident Verification ---

    @classmethod
    def verify_incident_resolution(cls, incident: IncidentRecord) -> dict:
        """Verify that an incident has been properly resolved"""
        results = {
            'incident_id': str(incident.id),
            'all_steps_completed': True,
            'steps_remaining': [],
            'verified_at': timezone.now().isoformat(),
        }

        for i, step in enumerate(incident.recovery_steps):
            if step not in incident.resolution:
                results['all_steps_completed'] = False
                results['steps_remaining'].append(step)

        if results['all_steps_completed']:
            incident.status = IncidentRecord.Status.RESOLVED
            incident.resolved_at = timezone.now()
            incident.save()

        return results

    # --- Backup Verification During Recovery ---

    @classmethod
    def verify_restore_integrity(cls, backup_record: BackupRecord,
                                   target_path: str) -> dict:
        """Verify data integrity after restore"""
        results = {
            'backup_id': str(backup_record.id),
            'restore_path': target_path,
            'checksum_valid': False,
            'data_readable': False,
            'corruption_detected': False,
            'errors': [],
        }

        target = Path(target_path)
        if not target.exists():
            results['errors'].append('Restore target not found')
            return results

        try:
            actual_checksum = cls._compute_checksum(target)
            expected_checksum = backup_record.checksum_sha256

            results['checksum_valid'] = (
                actual_checksum == expected_checksum if expected_checksum else False
            )

            ChecksumVerification.objects.create(
                verification_type=ChecksumVerification.VerificationType.RESTORE_INTEGRITY,
                file_path=target_path,
                expected_checksum=expected_checksum or '',
                actual_checksum=actual_checksum,
                matches=results['checksum_valid'],
                file_size=target.stat().st_size
            )

            # Try reading
            import gzip
            with gzip.open(target, 'rb') as f:
                data = f.read(1024)
                results['data_readable'] = len(data) > 0

            results['corruption_detected'] = not results['checksum_valid']

        except Exception as e:
            results['errors'].append(str(e))

        return results

    # --- Worker Recovery ---

    @classmethod
    def recover_failed_workers(cls) -> dict:
        """Recover stuck or failed Celery workers"""
        from apps.jobs.models import Job

        results = {
            'jobs_recovered': 0,
            'jobs_failed': 0,
            'stale_jobs_found': 0,
        }

        # Find stale processing jobs
        stale_cutoff = timezone.now() - timedelta(minutes=30)
        stale_jobs = Job.objects.filter(
            status__in=[Job.Status.PROCESSING, Job.Status.QUEUED],
            created_at__lt=stale_cutoff
        )

        results['stale_jobs_found'] = stale_jobs.count()

        for job in stale_jobs:
            try:
                job.status = Job.Status.FAILED
                job.error_message = 'Auto-recovered from stale state'
                job.updated_at = timezone.now()
                job.save()
                results['jobs_recovered'] += 1
            except Exception:
                results['jobs_failed'] += 1

        return results

    # --- Application Recovery ---

    @classmethod
    def verify_application_health(cls) -> dict:
        """Comprehensive application health check for recovery verification"""
        health = {
            'database': cls._check_database(),
            'redis': cls._check_redis(),
            'storage': cls._check_storage(),
            'celery': cls._check_celery(),
            'overall_healthy': True,
            'checked_at': timezone.now().isoformat(),
        }

        for component, status in health.items():
            if isinstance(status, dict) and not status.get('healthy', True):
                health['overall_healthy'] = False
                break

        return health

    @classmethod
    def _check_database(cls) -> dict:
        """Check database connectivity"""
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
                row = cursor.fetchone()
                return {'healthy': row[0] == 1, 'vendor': connection.vendor}
        except Exception as e:
            return {'healthy': False, 'error': str(e)}

    @classmethod
    def _check_redis(cls) -> dict:
        """Check Redis connectivity"""
        try:
            import redis
            from django.conf import settings
            r = redis.from_url(settings.CELERY_BROKER_URL)
            r.ping()
            return {'healthy': True}
        except Exception as e:
            return {'healthy': False, 'error': str(e)}

    @classmethod
    def _check_storage(cls) -> dict:
        """Check storage accessibility"""
        try:
            backup_dir = Path(settings.BASE_DIR).parent / 'backups'
            backup_dir.mkdir(exist_ok=True)
            test_file = backup_dir / '.health_check'
            test_file.write_text('ok')
            test_file.unlink()
            return {'healthy': True}
        except Exception as e:
            return {'healthy': False, 'error': str(e)}

    @classmethod
    def _check_celery(cls) -> dict:
        """Check Celery worker availability"""
        try:
            from apps.config.celery import app
            inspect = app.control.inspect(timeout=5.0)
            active = inspect.active()
            return {'healthy': active is not None, 'workers': len(active or {})}
        except Exception as e:
            return {'healthy': False, 'error': str(e)}

    # --- Chaos Testing Helpers ---

    @classmethod
    def simulate_database_failure(cls) -> dict:
        """Simulate database failure for testing"""
        return {
            'failure_type': 'database_connection_lost',
            'simulated_at': timezone.now().isoformat(),
            'recovery_expected': 'Database reconnection + job queue drain',
        }

    @classmethod
    def simulate_worker_failure(cls) -> dict:
        """Simulate worker failure for testing"""
        return {
            'failure_type': 'worker_process_crash',
            'simulated_at': timezone.now().isoformat(),
            'recovery_expected': 'Worker auto-restart + stale job recovery',
        }

    @classmethod
    def simulate_storage_failure(cls) -> dict:
        """Simulate storage failure for testing"""
        return {
            'failure_type': 'storage_unavailable',
            'simulated_at': timezone.now().isoformat(),
            'recovery_expected': 'Fallback storage + retry queue',
        }

    # --- Full Recovery ---

    @classmethod
    def execute_full_recovery(cls, backup_record: BackupRecord) -> dict:
        """Execute full recovery from backup"""
        results = {
            'steps': [],
            'success': True,
            'errors': [],
            'started_at': timezone.now().isoformat(),
        }

        try:
            # Step 1: Verify backup integrity
            from .backup_service import BackupService
            verification = BackupService.verify_backup(backup_record)
            results['steps'].append({'step': 'verify_backup', 'result': verification})

            if not verification.get('checksum_valid'):
                results['success'] = False
                results['errors'].append('Backup integrity verification failed')
                return results

            # Step 2: Restore database
            restore_ok = BackupService.restore_database(backup_record)
            results['steps'].append({'step': 'restore_database', 'result': {'success': restore_ok}})

            if not restore_ok:
                results['success'] = False
                results['errors'].append('Database restore failed')
                return results

            # Step 3: Verify application health
            health = cls.verify_application_health()
            results['steps'].append({'step': 'verify_health', 'result': health})

            # Step 4: Recover stale jobs
            worker_results = cls.recover_failed_workers()
            results['steps'].append({'step': 'recover_workers', 'result': worker_results})

            results['completed_at'] = timezone.now().isoformat()

        except Exception as e:
            results['success'] = False
            results['errors'].append(str(e))

        return results
