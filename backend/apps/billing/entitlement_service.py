"""
PDFWorld Billing - Entitlement Service

Centralized service for determining user access, limits, and quotas.
Data-driven from Plan/PlanLimit/FeatureEntitlement models.
"""

import logging
from typing import Optional, Tuple

from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Sum, F
from django.utils import timezone

from .models import (
    FeatureEntitlement,
    Plan,
    PlanLimit,
    Subscription,
)

logger = logging.getLogger('billing')


class EntitlementService:
    """Determine user entitlements from subscription/plan data"""

    @staticmethod
    def get_active_subscription(user: User) -> Optional[Subscription]:
        """Get user's active subscription"""
        return Subscription.objects.filter(
            user=user,
            status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIALING],
        ).select_related('plan', 'plan__limits').first()

    @staticmethod
    def get_current_plan(user: User) -> Optional[Plan]:
        """Get user's current plan from active subscription"""
        sub = EntitlementService.get_active_subscription(user)
        return sub.plan if sub else None

    @staticmethod
    def get_plan_limits(user: User) -> Optional[PlanLimit]:
        """Get plan limits for user"""
        plan = EntitlementService.get_current_plan(user)
        if plan:
            return PlanLimit.objects.filter(plan=plan).first()
        # Default to free plan limits
        return PlanLimit.objects.filter(plan__slug='free').first()

    @staticmethod
    def has_feature_access(user: User, feature_key: str) -> bool:
        """Check if user has access to a feature"""
        plan = EntitlementService.get_current_plan(user)
        if not plan:
            # Check free plan
            try:
                plan = Plan.objects.get(slug='free', active=True)
            except Plan.DoesNotExist:
                return False

        entitlement = FeatureEntitlement.objects.filter(
            plan=plan, feature_key=feature_key
        ).first()

        if not entitlement:
            return False

        return entitlement.access_level in ('limited', 'full')

    @staticmethod
    def get_feature_limit(user: User, feature_key: str) -> Optional[int]:
        """Get daily limit for a feature"""
        plan = EntitlementService.get_current_plan(user)
        if not plan:
            try:
                plan = Plan.objects.get(slug='free', active=True)
            except Plan.DoesNotExist:
                return None

        entitlement = FeatureEntitlement.objects.filter(
            plan=plan, feature_key=feature_key
        ).first()

        if entitlement:
            return entitlement.daily_limit
        return None

    @staticmethod
    def get_remaining_quota(user: User) -> dict:
        """Get remaining quota for all tracked resources"""
        limits = EntitlementService.get_plan_limits(user)
        if not limits:
            return {}

        from apps.usage.models import UserUsage
        today = timezone.now().date()
        daily = UserUsage.objects.filter(user=user, date=today).first()

        daily_conversions = daily.conversions_count if daily else 0
        daily_downloads = daily.downloads_count if daily else 0
        storage_used = daily.storage_used_bytes if daily else 0

        return {
            'plan': EntitlementService.get_current_plan(user) and EntitlementService.get_current_plan(user).slug or 'free',
            'daily_conversions': {
                'used': daily_conversions,
                'limit': limits.daily_conversions,
                'remaining': max(0, limits.daily_conversions - daily_conversions),
            },
            'monthly_conversions': {
                'used': UserUsage.objects.filter(
                    user=user, date__month=timezone.now().month
                ).aggregate(total=Sum('conversions_count'))['total'] or 0,
                'limit': limits.monthly_conversions,
            },
            'daily_downloads': {
                'used': daily_downloads,
                'limit': limits.daily_downloads,
                'remaining': max(0, limits.daily_downloads - daily_downloads),
            },
            'storage': {
                'used': storage_used,
                'limit': limits.storage_limit,
                'remaining': max(0, limits.storage_limit - storage_used),
            },
            'max_file_size': limits.max_file_size,
            'max_concurrent_jobs': limits.max_concurrent_jobs,
            'max_pages_per_document': limits.max_pages_per_document,
            'max_files_per_batch': limits.max_files_per_batch,
        }

    @staticmethod
    def check_entitlement(user: User, feature_key: str) -> Tuple[bool, str]:
        """Check if user has entitlement for a feature, return (allowed, reason)"""
        # Check subscription is active
        sub = EntitlementService.get_active_subscription(user)
        if not sub:
            return False, 'No active subscription'

        # Check feature access
        if not EntitlementService.has_feature_access(user, feature_key):
            return False, f'Feature not available on {sub.plan.name} plan'

        return True, 'ok'
