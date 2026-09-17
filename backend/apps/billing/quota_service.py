"""
PDFWorld Billing - Quota Service

Race-condition safe quota enforcement with atomic operations.
"""

import logging
from datetime import timedelta
from typing import Tuple, Optional

from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import F, Sum
from django.utils import timezone

from .entitlement_service import EntitlementService

logger = logging.getLogger('billing')


class BillingQuotaService:
    """Quota enforcement tied to subscription plans"""

    @staticmethod
    def check_conversion_quota(user: User) -> Tuple[bool, Optional[str], Optional[str]]:
        """Check if user can perform a conversion. Returns (allowed, code, message)"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return False, 'NO_PLAN', 'No subscription plan found'

        from apps.usage.models import UserUsage
        today = timezone.now().date()
        daily = UserUsage.objects.filter(user=user, date=today).first()
        used = daily.conversions_count if daily else 0

        if used >= limits.daily_conversions:
            return False, 'QUOTA_EXCEEDED', f'Daily conversion limit reached ({limits.daily_conversions})'

        # Monthly check
        month_start = today.replace(day=1)
        monthly_total = UserUsage.objects.filter(
            user=user, date__gte=month_start, date__lte=today
        ).aggregate(total=Sum('conversions_count'))['total'] or 0

        if monthly_total >= limits.monthly_conversions:
            return False, 'QUOTA_EXCEEDED', f'Monthly conversion limit reached ({limits.monthly_conversions})'

        return True, None, None

    @staticmethod
    def reserve_conversion(user: User) -> Tuple[bool, Optional[str], Optional[str]]:
        """Atomically reserve one conversion quota"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return False, 'NO_PLAN', 'No subscription plan found'

        today = timezone.now().date()

        with transaction.atomic():
            from apps.usage.models import UserUsage
            daily = UserUsage.objects.select_for_update().get_or_create(
                user=user, date=today
            )[0]

            if daily.conversions_count >= limits.daily_conversions:
                return False, 'QUOTA_EXCEEDED', f'Daily limit reached ({limits.daily_conversions})'

            UserUsage.objects.filter(
                user=user, date=today
            ).update(conversions_count=F('conversions_count') + 1)

            return True, None, None

    @staticmethod
    def release_conversion(user: User):
        """Release a reserved conversion (on failure)"""
        today = timezone.now().date()
        from apps.usage.models import UserUsage
        UserUsage.objects.filter(
            user=user, date=today
        ).update(conversions_count=F('conversions_count') - 1)

    @staticmethod
    def check_file_size(user: User, file_size: int) -> Tuple[bool, Optional[str]]:
        """Check if file size is within plan limits"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return False, 'No plan'

        if file_size > limits.max_file_size:
            return False, f'File too large (max {limits.max_file_size} bytes)'
        return True, None

    @staticmethod
    def check_storage(user: User, additional_bytes: int) -> Tuple[bool, Optional[str]]:
        """Check if user has storage remaining"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return False, 'No plan'

        from apps.usage.models import UserUsage
        today = timezone.now().date()
        daily = UserUsage.objects.filter(user=user, date=today).first()
        current = daily.storage_used_bytes if daily else 0

        if current + additional_bytes > limits.storage_limit:
            return False, f'Storage limit exceeded ({limits.storage_limit} bytes)'
        return True, None

    @staticmethod
    def check_concurrent_jobs(user: User) -> Tuple[bool, Optional[str]]:
        """Check if user can start a new job"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return False, 'No plan'

        try:
            from apps.usage.rate_limiter import concurrency_tracker
            active = concurrency_tracker.get_user_active_count(user.id)
            if active >= limits.max_concurrent_jobs:
                return False, f'Concurrent job limit reached ({limits.max_concurrent_jobs})'
        except Exception:
            pass

        return True, None

    @staticmethod
    def check_download(user: User) -> Tuple[bool, Optional[str], Optional[str]]:
        """Check if user can download"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return False, 'NO_PLAN', 'No plan'

        from apps.usage.models import UserUsage
        today = timezone.now().date()
        daily = UserUsage.objects.filter(user=user, date=today).first()
        used = daily.downloads_count if daily else 0

        if used >= limits.daily_downloads:
            return False, 'QUOTA_EXCEEDED', f'Daily download limit reached ({limits.daily_downloads})'

        return True, None, None

    @staticmethod
    def record_download(user: User):
        """Record a download"""
        today = timezone.now().date()
        from apps.usage.models import UserUsage
        UserUsage.objects.filter(
            user=user, date=today
        ).update(downloads_count=F('downloads_count') + 1)

    @staticmethod
    def get_quota_summary(user: User) -> dict:
        """Get full quota summary"""
        return EntitlementService.get_remaining_quota(user)
