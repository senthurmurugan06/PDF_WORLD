"""
PDFWorld Usage App - Quota Service

Atomic quota reservation, finalization, and enforcement.
Uses database transactions + Redis for race-condition prevention.
"""

import logging
from datetime import timedelta

from django.db import transaction
from django.db.models import F, Sum, Q
from django.utils import timezone

from .models import UserUsage, UsageLimit, UsageRecord
from .rate_limiter import rate_limiter, concurrency_tracker

logger = logging.getLogger(__name__)


class QuotaService:
    """Enforce usage quotas with atomic operations"""

    def __init__(self):
        pass

    def get_user_limits(self, user):
        """Get limits for user's plan"""
        profile = getattr(user, 'profile', None)
        plan = profile.plan if profile else 'free'
        return UsageLimit.get_for_plan(plan)

    def get_daily_usage(self, user, date=None):
        """Get or create daily usage record"""
        if date is None:
            date = timezone.now().date()
        usage, _ = UserUsage.objects.get_or_create(user=user, date=date)
        return usage

    def get_monthly_usage(self, user):
        """Get aggregated monthly usage"""
        today = timezone.now().date()
        month_start = today.replace(day=1)
        return UserUsage.objects.filter(
            user=user,
            date__gte=month_start,
            date__lte=today,
        ).aggregate(
            total_conversions=Sum('conversions_count'),
        )

    def check_daily_quota(self, user):
        """Check if user has daily conversions remaining"""
        limits = self.get_user_limits(user)
        daily = self.get_daily_usage(user)

        if daily.conversions_count >= limits.max_daily_conversions:
            logger.info('QUOTA_CHECK_DAILY_EXCEEDED', extra={
                'user_id': user.id, 'used': daily.conversions_count, 'limit': limits.max_daily_conversions,
            })
            return False, 'QUOTA_EXCEEDED', f'Daily conversion limit reached ({limits.max_daily_conversions}).'

        logger.debug('QUOTA_CHECK_DAILY_OK', extra={
            'user_id': user.id, 'used': daily.conversions_count, 'limit': limits.max_daily_conversions,
        })
        return True, None, None

    def check_monthly_quota(self, user):
        """Check if user has monthly conversions remaining"""
        limits = self.get_user_limits(user)
        monthly = self.get_monthly_usage(user)
        total = monthly['total_conversions'] or 0

        if total >= limits.max_monthly_conversions:
            logger.info('QUOTA_CHECK_MONTHLY_EXCEEDED', extra={
                'user_id': user.id, 'used': total, 'limit': limits.max_monthly_conversions,
            })
            return False, 'QUOTA_EXCEEDED', f'Monthly conversion limit reached ({limits.max_monthly_conversions}).'

        return True, None, None

    def check_concurrent(self, user):
        """Check if user can start a new conversion"""
        limits = self.get_user_limits(user)
        global_limit = getattr(
            __import__('django.conf', fromlist=['settings']).settings,
            'MAX_GLOBAL_CONCURRENT_CONVERSIONS', 50
        )
        return concurrency_tracker.can_start_conversion(
            user.id, limits.max_concurrent_jobs, global_limit
        )

    def reserve_quota(self, user):
        """
        Atomically reserve one conversion from daily + monthly quota.
        Returns (reserved, error_code, error_message)
        Uses F() expressions for atomic database operations.
        """
        limits = self.get_user_limits(user)
        today = timezone.now().date()

        with transaction.atomic():
            # Atomic daily quota check + reserve
            daily_usage = UserUsage.objects.select_for_update().get_or_create(
                user=user, date=today
            )[0]

            if daily_usage.conversions_count >= limits.max_daily_conversions:
                logger.info('QUOTA_RESERVE_DAILY_EXCEEDED', extra={
                    'user_id': user.id, 'used': daily_usage.conversions_count, 'limit': limits.max_daily_conversions,
                })
                return False, 'QUOTA_EXCEEDED', f'Daily conversion limit reached ({limits.max_daily_conversions}).'

            # Atomic monthly quota check
            month_start = today.replace(day=1)
            monthly_total = UserUsage.objects.filter(
                user=user,
                date__gte=month_start,
                date__lte=today,
            ).aggregate(total=Sum('conversions_count'))['total'] or 0

            if monthly_total >= limits.max_monthly_conversions:
                logger.info('QUOTA_RESERVE_MONTHLY_EXCEEDED', extra={
                    'user_id': user.id, 'used': monthly_total, 'limit': limits.max_monthly_conversions,
                })
                return False, 'QUOTA_EXCEEDED', f'Monthly conversion limit reached ({limits.max_monthly_conversions}).'

            # Reserve: increment daily count atomically
            UserUsage.objects.filter(
                user=user, date=today
            ).update(conversions_count=F('conversions_count') + 1)

            logger.info('QUOTA_RESERVED', extra={
                'user_id': user.id, 'daily_used': daily_usage.conversions_count + 1, 'monthly_used': monthly_total + 1,
            })
            return True, None, None

    def release_quota(self, user, was_successful=True):
        """
        Release a reserved conversion quota if it failed.
        System errors should not consume user quota.
        """
        today = timezone.now().date()
        UserUsage.objects.filter(
            user=user, date=today
        ).update(conversions_count=F('conversions_count') - 1)

        logger.info('QUOTA_RELEASED', extra={
            'user_id': user.id, 'was_successful': was_successful,
        })

        if not was_successful:
            UserUsage.objects.filter(
                user=user, date=today
            ).update(
                conversion_failures=F('conversion_failures') + 1,
                failed_conversions=F('failed_conversions') + 1,
            )

    def finalize_conversion(self, user, success=True, input_bytes=0, output_bytes=0, pages=0, format_type=None):
        """
        Finalize a conversion - update usage records.
        Called after conversion completes (success or failure).
        """
        today = timezone.now().date()

        with transaction.atomic():
            daily = UserUsage.objects.select_for_update().get_or_create(
                user=user, date=today
            )[0]

            if success:
                daily.increment_usage(
                    input_bytes=input_bytes,
                    output_bytes=output_bytes,
                    pages=pages,
                    format_type=format_type,
                )
                daily.increment_success()
            else:
                daily.increment_failures()

            # Update UsageRecord
            record, _ = UsageRecord.objects.get_or_create(user=user, date=today)
            record.conversions = F('conversions') + 1
            if success:
                record.successful_conversions = F('successful_conversions') + 1
            else:
                record.failed_conversions = F('failed_conversions') + 1
            record.bytes_uploaded = F('bytes_uploaded') + input_bytes
            record.bytes_downloaded = F('bytes_downloaded') + output_bytes
            record.pages_processed = F('pages_processed') + pages
            record.save()

    def increment_api_request(self, user):
        """Track API request count"""
        today = timezone.now().date()
        record, _ = UsageRecord.objects.get_or_create(user=user, date=today)
        UsageRecord.objects.filter(user=user, date=today).update(
            api_requests=F('api_requests') + 1
        )

    def get_usage_summary(self, user):
        """Get full usage summary for API"""
        limits = self.get_user_limits(user)
        daily = self.get_daily_usage(user)
        monthly = self.get_monthly_usage(user)

        # Storage usage
        try:
            from apps.files.services import FileService
            storage = FileService().get_storage_usage(user)
        except Exception:
            storage = {'total_bytes': 0, 'file_count': 0}

        # Concurrent usage
        concurrent_active = concurrency_tracker.get_user_active_count(user.id)
        global_active = concurrency_tracker.get_global_active_count()

        return {
            'plan': getattr(user, 'profile', None) and user.profile.plan or 'free',
            'daily': {
                'used': daily.conversions_count,
                'limit': limits.max_daily_conversions,
                'remaining': max(0, limits.max_daily_conversions - daily.conversions_count),
            },
            'monthly': {
                'used': monthly['total_conversions'] or 0,
                'limit': limits.max_monthly_conversions,
                'remaining': max(0, limits.max_monthly_conversions - (monthly['total_conversions'] or 0)),
            },
            'storage': {
                'used': storage['total_bytes'],
                'limit': limits.max_storage_bytes,
                'remaining': max(0, limits.max_storage_bytes - storage['total_bytes']),
            },
            'concurrent': {
                'active': concurrent_active,
                'limit': limits.max_concurrent_jobs,
                'global_active': global_active,
            },
            'rate_limits': {
                'requests_per_minute': limits.requests_per_minute,
                'conversion_requests_per_minute': limits.conversion_requests_per_minute,
                'upload_requests_per_minute': limits.upload_requests_per_minute,
            },
        }


# Global instance
quota_service = QuotaService()
