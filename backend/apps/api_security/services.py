"""
PDFWorld API Security - Services

Abuse detection, idempotency, blocking, and security logging.
"""

import hashlib
import logging
import time
from datetime import timedelta
from typing import Optional, Tuple

from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone

from .models import AbuseBlock, IdempotencyKey, SecurityEvent

logger = logging.getLogger('security')


def _get_client_ip(request) -> str:
    """Extract client IP from request"""
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '0.0.0.0')


class SecurityLogger:
    """Structured security event logging"""

    @staticmethod
    def log_event(
        event_type: str,
        severity: str = SecurityEvent.Severity.LOW,
        user=None,
        request=None,
        detail: dict = None,
        result: str = '',
        limit_type: str = '',
        limit_value: int = None,
        window_seconds: int = None,
        ip_address: str = None,
    ):
        """Log a security event"""
        event_ip = ip_address
        user_agent = ''
        endpoint = ''
        method = ''
        correlation_id = ''

        if request:
            event_ip = event_ip or _get_client_ip(request)
            user_agent = request.META.get('HTTP_USER_AGENT', '')[:500]
            endpoint = request.path[:500]
            method = request.method
            correlation_id = request.META.get('HTTP_X_CORRELATION_ID', '')

        event = SecurityEvent.objects.create(
            event_type=event_type,
            severity=severity,
            user=user,
            ip_address=event_ip,
            user_agent=user_agent,
            endpoint=endpoint,
            method=method,
            correlation_id=correlation_id,
            detail=detail or {},
            result=result,
            limit_type=limit_type,
            limit_value=limit_value,
            window_seconds=window_seconds,
        )

        log_level = {
            SecurityEvent.Severity.LOW: logging.INFO,
            SecurityEvent.Severity.MEDIUM: logging.WARNING,
            SecurityEvent.Severity.HIGH: logging.ERROR,
            SecurityEvent.Severity.CRITICAL: logging.CRITICAL,
        }.get(severity, logging.INFO)

        logger.log(log_level, f'SECURITY_EVENT:{event_type}', extra={
            'event_id': str(event.id),
            'event_type': event_type,
            'severity': severity,
            'user_id': user.id if user else None,
            'ip_address': event_ip,
            'endpoint': endpoint,
        })

        return event

    @staticmethod
    def log_rate_limit(event_type, limit_type, limit_value, window, user=None, request=None):
        return SecurityLogger.log_event(
            event_type=event_type,
            severity=SecurityEvent.Severity.MEDIUM,
            user=user,
            request=request,
            result='RATE_LIMITED',
            limit_type=limit_type,
            limit_value=limit_value,
            window_seconds=window,
            detail={'limit_type': limit_type, 'limit': limit_value, 'window': window},
        )

    @staticmethod
    def log_unauthorized(user, request, detail=None):
        return SecurityLogger.log_event(
            event_type=SecurityEvent.EventType.UNAUTHORIZED_ACCESS,
            severity=SecurityEvent.Severity.HIGH,
            user=user,
            request=request,
            result='DENIED',
            detail=detail or {},
        )

    @staticmethod
    def log_idor_attempt(user, request, target_type, target_id):
        return SecurityLogger.log_event(
            event_type=SecurityEvent.EventType.IDOR_ATTEMPT,
            severity=SecurityEvent.Severity.HIGH,
            user=user,
            request=request,
            result='BLOCKED',
            detail={'target_type': target_type, 'target_id': str(target_id)},
        )

    @staticmethod
    def log_malformed_upload(user, request, filename, error):
        return SecurityLogger.log_event(
            event_type=SecurityEvent.EventType.MALFORMED_UPLOAD,
            severity=SecurityEvent.Severity.MEDIUM,
            user=user,
            request=request,
            result='REJECTED',
            detail={'filename': filename, 'error': error},
        )

    @staticmethod
    def log_auth_failure(user, request, reason=''):
        return SecurityLogger.log_event(
            event_type=SecurityEvent.EventType.AUTH_FAILURE,
            severity=SecurityEvent.Severity.MEDIUM,
            user=user,
            request=request,
            result='DENIED',
            detail={'reason': reason},
        )


class AbuseDetector:
    """Detect suspicious abuse patterns"""

    # Thresholds (configurable via settings)
    UPLOAD_FLOOD_THRESHOLD = 20  # uploads per minute
    CONVERSION_FLOOD_THRESHOLD = 15  # conversions per minute
    DOWNLOAD_FLOOD_THRESHOLD = 30  # downloads per minute
    JOB_FLOOD_THRESHOLD = 20  # jobs per minute
    MALFORMED_FILE_THRESHOLD = 5  # malformed files per 10 minutes
    AUTH_FAILURE_THRESHOLD = 10  # auth failures per 15 minutes
    IDOR_THRESHOLD = 5  # IDOR attempts per 10 minutes

    @classmethod
    def check_upload_flood(cls, user_id: str, ip: str) -> bool:
        """Check for upload flooding"""
        cutoff = timezone.now() - timedelta(minutes=1)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.UPLOAD_FLOOD,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.UPLOAD_FLOOD_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.UPLOAD_FLOOD,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def check_conversion_flood(cls, user_id: str, ip: str) -> bool:
        """Check for conversion flooding"""
        cutoff = timezone.now() - timedelta(minutes=1)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.CONVERSION_ABUSE,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.CONVERSION_FLOOD_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.CONVERSION_FLOOD,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def check_download_flood(cls, user_id: str, ip: str) -> bool:
        """Check for download flooding"""
        cutoff = timezone.now() - timedelta(minutes=1)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.DOWNLOAD_ABUSE,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.DOWNLOAD_FLOOD_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.DOWNLOAD_FLOOD,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def check_job_flood(cls, user_id: str, ip: str) -> bool:
        """Check for job flooding"""
        cutoff = timezone.now() - timedelta(minutes=1)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.JOB_FLOOD,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.JOB_FLOOD_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.QUEUE_FLOOD,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def check_malformed_files(cls, user_id: str, ip: str) -> bool:
        """Check for repeated malformed file uploads"""
        cutoff = timezone.now() - timedelta(minutes=10)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.MALFORMED_UPLOAD,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.MALFORMED_FILE_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.MALFORMED_FILES,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def check_auth_failures(cls, user_id: str, ip: str) -> bool:
        """Check for repeated auth failures (brute force)"""
        cutoff = timezone.now() - timedelta(minutes=15)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.AUTH_FAILURE,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.AUTH_FAILURE_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.BRUTE_FORCE,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def check_idor_attempts(cls, user_id: str, ip: str) -> bool:
        """Check for repeated IDOR attempts"""
        cutoff = timezone.now() - timedelta(minutes=10)
        recent = SecurityEvent.objects.filter(
            event_type=SecurityEvent.EventType.IDOR_ATTEMPT,
            created_at__gte=cutoff,
        ).filter(Q(user_id=user_id) | Q(ip_address=ip)).count()

        if recent >= cls.IDOR_THRESHOLD:
            cls._trigger_block(
                AbuseBlock.Reason.IDOR_ATTEMPTS,
                user_id=user_id,
                ip=ip,
            )
            return True
        return False

    @classmethod
    def _trigger_block(cls, reason, user_id=None, ip=None, duration_minutes=30):
        """Create an abuse block"""
        block_user = None
        if user_id:
            try:
                block_user = User.objects.get(id=user_id)
            except User.DoesNotExist:
                pass

        existing = AbuseBlock.objects.filter(
            reason=reason,
            is_active=True,
        ).filter(
            Q(user=block_user) | Q(ip_address=ip) if ip else Q(user=block_user)
        ).first()

        if existing:
            return existing

        block = AbuseBlock.objects.create(
            block_type=AbuseBlock.BlockType.USER if block_user else AbuseBlock.BlockType.IP,
            reason=reason,
            user=block_user,
            ip_address=ip if not block_user else None,
            permanent=False,
            expires_at=timezone.now() + timedelta(minutes=duration_minutes),
        )

        SecurityLogger.log_event(
            event_type=SecurityEvent.EventType.SECURITY_BLOCK,
            severity=SecurityEvent.Severity.HIGH,
            user=block_user,
            detail={'reason': reason, 'block_id': str(block.id), 'expires_at': block.expires_at.isoformat()},
            result='BLOCKED',
        )

        return block


class BlockService:
    """Check and manage abuse blocks"""

    @staticmethod
    def is_blocked(user=None, ip: str = None) -> Tuple[bool, Optional[AbuseBlock]]:
        """Check if a user or IP is blocked"""
        now = timezone.now()
        query = AbuseBlock.objects.filter(is_active=True)

        if user:
            block = query.filter(
                Q(user=user) | Q(ip_address=ip)
            ).filter(
                Q(permanent=True) | Q(expires_at__gt=now)
            ).first()
            if block:
                return True, block

        if ip:
            block = query.filter(
                ip_address=ip,
                block_type=AbuseBlock.BlockType.IP,
            ).filter(
                Q(permanent=True) | Q(expires_at__gt=now)
            ).first()
            if block:
                return True, block

        return False, None

    @staticmethod
    def cleanup_expired():
        """Deactivate expired blocks"""
        AbuseBlock.objects.filter(
            is_active=True,
            permanent=False,
            expires_at__lt=timezone.now(),
        ).update(is_active=False)


class IdempotencyService:
    """Idempotency key management for expensive operations"""

    KEY_EXPIRY_MINUTES = 60

    @staticmethod
    def generate_key(user_id: str, operation_type: str, payload_hash: str) -> str:
        """Generate idempotency key"""
        raw = f'{user_id}:{operation_type}:{payload_hash}'
        return hashlib.sha256(raw.encode()).hexdigest()

    @staticmethod
    def check_key(key: str, user) -> Optional[dict]:
        """Check if idempotency key already exists and is completed"""
        try:
            record = IdempotencyKey.objects.get(key=key, user=user)
            if record.status == IdempotencyKey.Status.COMPLETED:
                return record.result
            elif record.status == IdempotencyKey.Status.PENDING:
                return {'pending': True}
        except IdempotencyKey.DoesNotExist:
            pass
        return None

    @staticmethod
    def acquire_key(key: str, user, operation_type: str) -> bool:
        """Try to acquire an idempotency key (atomic)"""
        now = timezone.now()
        expires_at = now + timedelta(minutes=IdempotencyService.KEY_EXPIRY_MINUTES)

        try:
            with transaction.atomic():
                existing = IdempotencyKey.objects.select_for_update().filter(
                    key=key, user=user
                ).first()

                if existing:
                    if existing.status == IdempotencyKey.Status.COMPLETED:
                        return False  # Already completed
                    if existing.expires_at < now:
                        existing.delete()
                    else:
                        return False  # Pending and not expired

                IdempotencyKey.objects.create(
                    key=key,
                    user=user,
                    operation_type=operation_type,
                    status=IdempotencyKey.Status.PENDING,
                    expires_at=expires_at,
                )
                return True

        except Exception:
            return False

    @staticmethod
    def complete_key(key: str, user, result: dict, response_status: int = 200):
        """Mark idempotency key as completed"""
        IdempotencyKey.objects.filter(
            key=key, user=user
        ).update(
            status=IdempotencyKey.Status.COMPLETED,
            result=result,
            response_status=response_status,
        )

    @staticmethod
    def fail_key(key: str, user, error: dict):
        """Mark idempotency key as failed"""
        IdempotencyKey.objects.filter(
            key=key, user=user
        ).update(
            status=IdempotencyKey.Status.FAILED,
            result=error,
        )

    @staticmethod
    def cleanup_expired():
        """Delete expired idempotency keys"""
        IdempotencyKey.objects.filter(expires_at__lt=timezone.now()).delete()


# Global instances
security_logger = SecurityLogger()
abuse_detector = AbuseDetector()
block_service = BlockService()
idempotency_service = IdempotencyService()
