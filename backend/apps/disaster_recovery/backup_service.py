"""
PDFWorld Disaster Recovery - Backup Service

Database backup, storage backup, configuration backup, verification.
"""

import hashlib
import json
import os
import subprocess
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from django.conf import settings
from django.utils import timezone

from .models import BackupRecord, ChecksumVerification


class BackupService:
    """Manages backup operations for all components"""

    BACKUP_DIR = Path(settings.BASE_DIR).parent / 'backups'
    RETENTION_DEFAULT = 30
    ENCRYPTION_KEY_ENV = 'BACKUP_ENCRYPTION_KEY'

    @classmethod
    def get_backup_dir(cls, backup_type: str) -> Path:
        """Get backup directory for type"""
        path = cls.BACKUP_DIR / backup_type
        path.mkdir(parents=True, exist_ok=True)
        return path

    @classmethod
    def compute_checksum(cls, file_path: str) -> str:
        """Compute SHA-256 checksum of file"""
        sha256 = hashlib.sha256()
        with open(file_path, 'rb') as f:
            for chunk in iter(lambda: f.read(8192), b''):
                sha256.update(chunk)
        return sha256.hexdigest()

    @classmethod
    def compute_data_checksum(cls, data: bytes) -> str:
        """Compute SHA-256 checksum of data"""
        return hashlib.sha256(data).hexdigest()

    @classmethod
    def encrypt_file(cls, file_path: str, output_path: str) -> bool:
        """Encrypt file using openssl (if key configured)"""
        key = os.environ.get(cls.ENCRYPTION_KEY_ENV)
        if not key:
            return False
        try:
            result = subprocess.run(
                ['openssl', 'enc', '-aes-256-cbc', '-salt', '-pbkdf2',
                 '-in', file_path, '-out', output_path, '-pass', f'pass:{key}'],
                capture_output=True, timeout=300
            )
            return result.returncode == 0
        except Exception:
            return False

    @classmethod
    def decrypt_file(cls, file_path: str, output_path: str) -> bool:
        """Decrypt file using openssl"""
        key = os.environ.get(cls.ENCRYPTION_KEY_ENV)
        if not key:
            return False
        try:
            result = subprocess.run(
                ['openssl', 'enc', '-d', '-aes-256-cbc', '-pbkdf2',
                 '-in', file_path, '-out', output_path, '-pass', f'pass:{key}'],
                capture_output=True, timeout=300
            )
            return result.returncode == 0
        except Exception:
            return False

    # --- Database Backup ---

    @classmethod
    def backup_database_full(cls) -> BackupRecord:
        """Full database backup using pg_dump"""
        record = BackupRecord.objects.create(
            backup_type=BackupRecord.BackupType.DATABASE_FULL,
            status=BackupRecord.Status.RUNNING,
            started_at=timezone.now()
        )

        try:
            backup_dir = cls.get_backup_dir('database')
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            backup_file = backup_dir / f'full_{timestamp}.sql.gz'
            metadata_file = backup_dir / f'full_{timestamp}.meta.json'

            # Get database info
            db_url = os.environ.get('DATABASE_URL', settings.DATABASES['default'].get('NAME', ''))
            db_name = settings.DATABASES['default'].get('NAME', 'pdfworld')
            db_user = settings.DATABASES['default'].get('USER', 'postgres')
            db_host = settings.DATABASES['default'].get('HOST', 'localhost')
            db_port = settings.DATABASES['default'].get('PORT', '5432')

            # Attempt pg_dump (may fail in test/dev with SQLite)
            cmd = [
                'pg_dump', '--no-owner', '--no-acl', '--clean',
                '-h', db_host, '-p', str(db_port), '-U', db_user, db_name
            ]

            try:
                result = subprocess.run(
                    cmd, capture_output=True, timeout=3600, text=True
                )
                if result.returncode != 0:
                    raise RuntimeError(f'pg_dump failed: {result.stderr}')

                # Compress
                sql_data = result.stdout.encode('utf-8')
                import gzip
                with gzip.open(backup_file, 'wb') as f:
                    f.write(sql_data)

                record.size_bytes = backup_file.stat().st_size
                record.checksum_sha256 = cls.compute_checksum(str(backup_file))
            except FileNotFoundError:
                # pg_dump not available (dev/test) - use Django dumpdata
                result = subprocess.run(
                    [os.path.join(settings.BASE_DIR, 'manage.py'), 'dumpdata',
                     '--indent', '2', '--exclude', 'contenttypes', '--exclude', 'auth.permission'],
                    capture_output=True, timeout=600, text=True,
                    env={**os.environ, 'DJANGO_SETTINGS_MODULE': 'config.settings.base',
                         'SECRET_KEY': os.environ.get('SECRET_KEY', 'test-key-for-backup')}
                )
                if result.returncode != 0:
                    raise RuntimeError(f'dumpdata failed: {result.stderr}')

                sql_data = result.stdout.encode('utf-8')
                import gzip
                with gzip.open(backup_file, 'wb') as f:
                    f.write(sql_data)

                record.size_bytes = backup_file.stat().st_size
                record.checksum_sha256 = cls.compute_checksum(str(backup_file))

            # Write metadata
            metadata = {
                'backup_type': 'database_full',
                'database': db_name,
                'timestamp': timestamp,
                'checksum': record.checksum_sha256,
                'size_bytes': record.size_bytes,
                'encrypted': record.encrypted,
                'backup_file': str(backup_file),
                'table_counts': cls._get_table_counts(),
            }
            with open(metadata_file, 'w') as f:
                json.dump(metadata, f, indent=2)

            record.row_counts = metadata['table_counts']
            record.storage_path = str(backup_file)
            record.status = BackupRecord.Status.COMPLETED
            record.completed_at = timezone.now()
            record.duration_seconds = (record.completed_at - record.started_at).total_seconds()
            record.save()

            return record

        except Exception as e:
            record.status = BackupRecord.Status.FAILED
            record.error_message = str(e)[:2000]
            record.completed_at = timezone.now()
            record.duration_seconds = (record.completed_at - record.started_at).total_seconds()
            record.save()
            raise

    @classmethod
    def _get_table_counts(cls) -> dict:
        """Get row counts for all tables"""
        from django.db import connection
        counts = {}
        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
                )
                tables = [row[0] for row in cursor.fetchall()]
                for table in tables:
                    try:
                        cursor.execute(f'SELECT COUNT(*) FROM "{table}"')
                        counts[table] = cursor.fetchone()[0]
                    except Exception:
                        counts[table] = -1
        except Exception:
            # SQLite or no access
            from django.apps import apps
            for model in apps.get_models():
                try:
                    counts[model._meta.label] = model.objects.count()
                except Exception:
                    pass
        return counts

    @classmethod
    def restore_database(cls, backup_record: BackupRecord, target_db: str = None) -> bool:
        """Restore database from backup"""
        backup_path = Path(backup_record.storage_path)
        if not backup_path.exists():
            raise FileNotFoundError(f'Backup file not found: {backup_path}')

        try:
            import gzip
            with gzip.open(backup_path, 'rb') as f:
                sql_data = f.read().decode('utf-8')

            # For SQLite (test environment)
            from django.db import connection
            if connection.vendor == 'sqlite':
                with connection.cursor() as cursor:
                    cursor.executescript(sql_data)
                return True

            # For PostgreSQL
            db_name = target_db or settings.DATABASES['default'].get('NAME', 'pdfworld')
            db_user = settings.DATABASES['default'].get('USER', 'postgres')
            db_host = settings.DATABASES['default'].get('HOST', 'localhost')
            db_port = settings.DATABASES['default'].get('PORT', '5432')

            cmd = [
                'psql', '-h', db_host, '-p', str(db_port), '-U', db_user,
                '-d', db_name, '-c', sql_data
            ]
            result = subprocess.run(cmd, capture_output=True, timeout=3600, text=True)
            return result.returncode == 0

        except Exception as e:
            raise RuntimeError(f'Restore failed: {e}')

    # --- Configuration Backup ---

    @classmethod
    def backup_configuration(cls) -> BackupRecord:
        """Backup configuration files"""
        record = BackupRecord.objects.create(
            backup_type=BackupRecord.BackupType.CONFIGURATION,
            status=BackupRecord.Status.RUNNING,
            started_at=timezone.now()
        )

        try:
            backup_dir = cls.get_backup_dir('config')
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            config_data = {}

            # Collect config files
            config_files = [
                settings.BASE_DIR / 'config' / 'settings' / 'base.py',
                settings.BASE_DIR / 'config' / 'settings' / 'production.py',
                settings.BASE_DIR / 'config' / 'celery.py',
                settings.BASE_DIR / 'config' / 'urls.py',
                Path(settings.BASE_DIR).parent / 'docker-compose.yml',
                Path(settings.BASE_DIR).parent / 'Dockerfile',
                Path(settings.BASE_DIR).parent / 'Dockerfile.celery',
            ]

            for config_file in config_files:
                if config_file.exists():
                    try:
                        with open(config_file) as f:
                            config_data[str(config_file)] = f.read()
                    except Exception:
                        pass

            # Include .env.example (sanitized)
            env_example = Path(settings.BASE_DIR).parent / '.env.example'
            if env_example.exists():
                with open(env_example) as f:
                    config_data['.env.example'] = f.read()

            # Save
            config_file_path = backup_dir / f'config_{timestamp}.json'
            with open(config_file_path, 'w') as f:
                json.dump(config_data, f, indent=2)

            record.storage_path = str(config_file_path)
            record.size_bytes = config_file_path.stat().st_size
            record.checksum_sha256 = cls.compute_checksum(str(config_file_path))
            record.status = BackupRecord.Status.COMPLETED
            record.completed_at = timezone.now()
            record.duration_seconds = (record.completed_at - record.started_at).total_seconds()
            record.save()

            return record

        except Exception as e:
            record.status = BackupRecord.Status.FAILED
            record.error_message = str(e)[:2000]
            record.completed_at = timezone.now()
            record.save()
            raise

    # --- Backup Verification ---

    @classmethod
    def verify_backup(cls, backup_record: BackupRecord) -> dict:
        """Verify backup integrity"""
        results = {
            'backup_id': str(backup_record.id),
            'file_exists': False,
            'checksum_valid': False,
            'file_size_match': False,
            'readable': False,
            'errors': []
        }

        try:
            backup_path = Path(backup_record.storage_path)
            results['file_exists'] = backup_path.exists()

            if not results['file_exists']:
                results['errors'].append('Backup file not found')
                return results

            # Check file size
            actual_size = backup_path.stat().st_size
            results['file_size_match'] = actual_size == backup_record.size_bytes

            if not results['file_size_match']:
                results['errors'].append(
                    f'Size mismatch: expected {backup_record.size_bytes}, got {actual_size}'
                )

            # Check checksum
            actual_checksum = cls.compute_checksum(str(backup_path))
            results['checksum_valid'] = actual_checksum == backup_record.checksum_sha256

            if not results['checksum_valid']:
                results['errors'].append(
                    f'Checksum mismatch: expected {backup_record.checksum_sha256}, got {actual_checksum}'
                )

            # Check readable
            import gzip
            with gzip.open(backup_path, 'rb') as f:
                data = f.read(1024)
                results['readable'] = len(data) > 0

            # Record verification
            ChecksumVerification.objects.create(
                verification_type=ChecksumVerification.VerificationType.BACKUP_INTEGRITY,
                file_path=str(backup_path),
                expected_checksum=backup_record.checksum_sha256,
                actual_checksum=actual_checksum,
                matches=results['checksum_valid'],
                file_size=actual_size
            )

        except Exception as e:
            results['errors'].append(str(e))

        return results

    # --- Expiration ---

    @classmethod
    def expire_old_backups(cls, dry_run: bool = False) -> list:
        """Delete backups past their retention period"""
        expired = []
        cutoff = timezone.now()
        records = BackupRecord.objects.filter(
            status=BackupRecord.Status.COMPLETED,
            expires_at__lte=cutoff
        )

        for record in records:
            if dry_run:
                expired.append(str(record.id))
                continue

            try:
                backup_path = Path(record.storage_path)
                if backup_path.exists():
                    backup_path.unlink()
                record.status = BackupRecord.Status.EXPIRED
                record.save()
                expired.append(str(record.id))
            except Exception:
                pass

        return expired

    # --- Summary ---

    @classmethod
    def get_backup_summary(cls) -> dict:
        """Get backup summary"""
        from django.db.models import Sum, Count
        summary = BackupRecord.objects.aggregate(
            total_backups=Count('id'),
            total_size=Sum('size_bytes')
        )

        by_type = {}
        for bt in BackupRecord.BackupType:
            type_stats = BackupRecord.objects.filter(
                backup_type=bt[0],
                status=BackupRecord.Status.COMPLETED
            ).aggregate(count=Count('id'), size=Sum('size_bytes'))
            by_type[bt[0]] = type_stats

        latest = {}
        for bt in BackupRecord.BackupType:
            last = BackupRecord.objects.filter(
                backup_type=bt[0],
                status=BackupRecord.Status.COMPLETED
            ).order_by('-created_at').first()
            if last:
                latest[bt[0]] = {
                    'id': str(last.id),
                    'created_at': last.created_at.isoformat(),
                    'size_bytes': last.size_bytes,
                    'checksum': last.checksum_sha256[:16],
                }

        return {
            **summary,
            'by_type': by_type,
            'latest': latest,
        }
