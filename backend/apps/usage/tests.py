"""
PDFWorld Usage App - Tests

Comprehensive tests for rate limiting, quotas, concurrency,
and abuse protection.
"""

import time
import threading
from unittest.mock import patch, MagicMock, PropertyMock

from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.test import RequestFactory
from rest_framework.test import APIClient

from apps.usage.models import UserUsage, UsageLimit, UsageRecord
from apps.usage.rate_limiter import RateLimiter, ConcurrencyTracker
from apps.usage.quota_service import QuotaService
from apps.conversions.models import ConversionJob


class PlanQuotaTest(TestCase):
    """Test plan quota configuration (Task 1)"""

    def test_free_plan_defaults(self):
        limits = UsageLimit.get_for_plan('free')
        self.assertEqual(limits.max_daily_conversions, 20)
        self.assertEqual(limits.max_monthly_conversions, 300)
        self.assertEqual(limits.max_concurrent_jobs, 1)
        self.assertEqual(limits.requests_per_minute, 60)
        self.assertEqual(limits.max_file_size_bytes, 200 * 1024 * 1024)

    def test_pro_plan_defaults(self):
        limits = UsageLimit.get_for_plan('pro')
        self.assertEqual(limits.max_daily_conversions, 200)
        self.assertEqual(limits.max_monthly_conversions, 5000)
        self.assertEqual(limits.max_concurrent_jobs, 3)
        self.assertEqual(limits.requests_per_minute, 120)
        self.assertEqual(limits.max_file_size_bytes, 500 * 1024 * 1024)

    def test_business_plan_defaults(self):
        limits = UsageLimit.get_for_plan('business')
        self.assertEqual(limits.max_daily_conversions, 1000)
        self.assertEqual(limits.max_monthly_conversions, 20000)
        self.assertEqual(limits.max_concurrent_jobs, 10)
        self.assertEqual(limits.requests_per_minute, 300)

    def test_plan_modifiable(self):
        limits = UsageLimit.get_for_plan('free')
        limits.max_daily_conversions = 25
        limits.save()
        limits.refresh_from_db()
        self.assertEqual(limits.max_daily_conversions, 25)

    def test_plan_fields(self):
        limits = UsageLimit.get_for_plan('free')
        self.assertTrue(hasattr(limits, 'max_storage_bytes'))
        self.assertTrue(hasattr(limits, 'conversion_requests_per_minute'))
        self.assertTrue(hasattr(limits, 'upload_requests_per_minute'))
        self.assertTrue(hasattr(limits, 'enabled'))


class UsageRecordTest(TestCase):
    """Test UsageRecord model (Task 2)"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )

    def test_create_usage_record(self):
        record = UsageRecord.objects.create(
            user=self.user,
            conversions=5,
            successful_conversions=4,
            failed_conversions=1,
            pages_processed=20,
            bytes_uploaded=1024 * 1024,
            api_requests=50,
        )
        self.assertEqual(record.conversions, 5)
        self.assertEqual(record.api_requests, 50)

    def test_unique_together(self):
        UsageRecord.objects.create(user=self.user, date='2026-01-01', conversions=1)
        with self.assertRaises(Exception):
            UsageRecord.objects.create(user=self.user, date='2026-01-01', conversions=2)


class QuotaServiceTest(TestCase):
    """Test quota service (Tasks 6, 7, 8)"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )
        self.quota = QuotaService()

    def test_check_daily_quota_available(self):
        allowed, code, msg = self.quota.check_daily_quota(self.user)
        self.assertTrue(allowed)
        self.assertIsNone(code)

    def test_check_daily_quota_exhausted(self):
        limits = UsageLimit.get_for_plan('free')
        for _ in range(limits.max_daily_conversions):
            self.quota.reserve_quota(self.user)
        allowed, code, msg = self.quota.check_daily_quota(self.user)
        self.assertFalse(allowed)
        self.assertEqual(code, 'QUOTA_EXCEEDED')

    def test_reserve_quota(self):
        reserved, code, msg = self.quota.reserve_quota(self.user)
        self.assertTrue(reserved)
        daily = self.quota.get_daily_usage(self.user)
        self.assertEqual(daily.conversions_count, 1)

    def test_reserve_quota_exhausted(self):
        limits = UsageLimit.get_for_plan('free')
        for _ in range(limits.max_daily_conversions):
            self.quota.reserve_quota(self.user)
        reserved, code, msg = self.quota.reserve_quota(self.user)
        self.assertFalse(reserved)
        self.assertEqual(code, 'QUOTA_EXCEEDED')

    def test_release_quota(self):
        self.quota.reserve_quota(self.user)
        daily = self.quota.get_daily_usage(self.user)
        self.assertEqual(daily.conversions_count, 1)
        self.quota.release_quota(self.user, was_successful=False)
        daily.refresh_from_db()
        self.assertEqual(daily.conversions_count, 0)
        self.assertEqual(daily.conversion_failures, 1)

    def test_finalize_conversion_success(self):
        self.quota.reserve_quota(self.user)
        self.quota.finalize_conversion(
            self.user, success=True,
            input_bytes=1024, output_bytes=2048, pages=5,
            format_type='docx'
        )
        daily = self.quota.get_daily_usage(self.user)
        self.assertEqual(daily.successful_conversions, 1)
        self.assertEqual(daily.total_input_bytes, 1024)

    def test_finalize_conversion_failure(self):
        self.quota.reserve_quota(self.user)
        self.quota.finalize_conversion(self.user, success=False)
        daily = self.quota.get_daily_usage(self.user)
        self.assertEqual(daily.failed_conversions, 1)

    def test_usage_summary(self):
        summary = self.quota.get_usage_summary(self.user)
        self.assertIn('plan', summary)
        self.assertIn('daily', summary)
        self.assertIn('monthly', summary)
        self.assertIn('storage', summary)
        self.assertIn('concurrent', summary)
        self.assertIn('rate_limits', summary)

    def test_increment_api_request(self):
        self.quota.increment_api_request(self.user)
        record = UsageRecord.objects.get(user=self.user)
        self.assertEqual(record.api_requests, 1)


class ConcurrencyTrackerTest(TestCase):
    """Test concurrency tracking (Tasks 9, 10)"""

    def setUp(self):
        self.tracker = ConcurrencyTracker()

    @patch.object(ConcurrencyTracker, 'is_available', return_value=True)
    def test_start_and_end_conversion(self, mock_avail):
        with patch.object(self.tracker, 'redis') as mock_redis:
            mock_redis.pipeline.return_value.__enter__ = MagicMock(return_value=MagicMock())
            mock_redis.pipeline.return_value.__exit__ = MagicMock(return_value=False)
            mock_redis.scard.return_value = 0

            self.tracker.start_conversion('conv-1', 1)
            self.tracker.end_conversion('conv-1', 1)

    def test_concurrent_limit_check(self):
        with patch.object(self.tracker, 'get_user_active_count', return_value=0), \
             patch.object(self.tracker, 'get_global_active_count', return_value=0):
            allowed, code, msg = self.tracker.can_start_conversion(1, 3, 50)
            self.assertTrue(allowed)

    def test_user_concurrent_limit_exceeded(self):
        with patch.object(self.tracker, 'get_user_active_count', return_value=3), \
             patch.object(self.tracker, 'get_global_active_count', return_value=5):
            allowed, code, msg = self.tracker.can_start_conversion(1, 3, 50)
            self.assertFalse(allowed)
            self.assertEqual(code, 'CONCURRENT_LIMIT_EXCEEDED')

    def test_global_concurrent_limit_exceeded(self):
        with patch.object(self.tracker, 'get_user_active_count', return_value=0), \
             patch.object(self.tracker, 'get_global_active_count', return_value=50):
            allowed, code, msg = self.tracker.can_start_conversion(1, 3, 50)
            self.assertFalse(allowed)
            self.assertEqual(code, 'GLOBAL_CONCURRENCY_EXCEEDED')


class RaceConditionTest(TestCase):
    """
    Test atomic quota reservation (Task 16).

    SQLite in-memory doesn't support concurrent writes from threads.
    The atomic reservation logic (SELECT FOR UPDATE + transaction.atomic)
    is tested sequentially. In production with PostgreSQL, this provides
    true race-condition protection.
    """

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )
        self.quota = QuotaService()
        limits = UsageLimit.get_for_plan('free')
        limits.max_daily_conversions = 10
        limits.save()

    def test_sequential_reservation_respects_limit(self):
        """Reserve up to limit, then reject"""
        for _ in range(10):
            reserved, _, _ = self.quota.reserve_quota(self.user)
            self.assertTrue(reserved)

        reserved, code, msg = self.quota.reserve_quota(self.user)
        self.assertFalse(reserved)
        self.assertEqual(code, 'QUOTA_EXCEEDED')

    def test_release_restores_quota(self):
        """Releasing quota makes it available again"""
        self.quota.reserve_quota(self.user)
        daily = self.quota.get_daily_usage(self.user)
        self.assertEqual(daily.conversions_count, 1)

        self.quota.release_quota(self.user, was_successful=False)
        daily.refresh_from_db()
        self.assertEqual(daily.conversions_count, 0)

        # Can reserve again
        reserved, _, _ = self.quota.reserve_quota(self.user)
        self.assertTrue(reserved)


class RateLimiterTest(TestCase):
    """Test Redis rate limiter (Tasks 3, 4, 5)"""

    def setUp(self):
        self.limiter = RateLimiter()

    def test_rate_limit_available(self):
        allowed, remaining, retry_after, reset_at = self.limiter.check_rate_limit(
            scope='api', limit=60, window_seconds=60, user_id=1
        )
        self.assertTrue(allowed)
        self.assertGreaterEqual(remaining, 0)

    def test_rate_limit_exceeded(self):
        # Use unique scope/id to avoid stale keys
        for _ in range(5):
            self.limiter.check_rate_limit(
                scope='test_exceed_scope', limit=5, window_seconds=60, user_id=9999
            )
        allowed, remaining, retry_after, reset_at = self.limiter.check_rate_limit(
            scope='test_exceed_scope', limit=5, window_seconds=60, user_id=9999
        )
        self.assertFalse(allowed)
        self.assertEqual(remaining, 0)
        self.assertGreater(retry_after, 0)

    def test_rate_limit_reset(self):
        self.limiter.reset('test_reset_scope_8888', user_id=8888)
        allowed, remaining, _, _ = self.limiter.check_rate_limit(
            scope='test_reset_scope_8888', limit=60, window_seconds=60, user_id=8888
        )
        self.assertTrue(allowed)

    def test_rate_limit_headers(self):
        allowed, remaining, retry_after, reset_at = self.limiter.check_rate_limit(
            scope='api', limit=60, window_seconds=60, user_id=1
        )
        self.assertIsInstance(reset_at, int)
        self.assertGreater(reset_at, 0)


CONVERSION_CREATE_DATA = {
    'original_filename': 'test.pdf',
    'original_format': 'pdf',
    'target_format': 'docx',
    'file_size': 1024,
}


class APIEndpointTest(TestCase):
    """Test API endpoints with rate limiting and quotas.

    All conversion-create tests mock Redis-dependent components:
    - Throttle rate limiting (via the throttles module's rate_limiter reference)
    - Concurrency tracking (via quota_service's concurrency_tracker reference)
    """

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )

    def test_unauthenticated_usage(self):
        response = self.client.get('/api/usage/')
        self.assertIn(response.status_code, [401, 403])

    @patch('apps.usage.rate_limiter.concurrency_tracker.get_user_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_global_active_count', return_value=0)
    def test_authenticated_usage(self, mock_global, mock_user):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/usage/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('plan', response.data)
        self.assertIn('daily', response.data)
        self.assertIn('monthly', response.data)
        self.assertIn('concurrent', response.data)

    def test_usage_limits(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/usage/limits/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('plan', response.data)
        self.assertIn('limits', response.data)

    @patch('apps.usage.rate_limiter.rate_limiter.check_rate_limit', return_value=(True, 50, 0, 9999999999))
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_user_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_global_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.can_start_conversion', return_value=(True, None, None))
    def test_conversion_create(self, mock_concurrent, mock_global, mock_user, mock_rate):
        self.client.force_authenticate(user=self.user)
        response = self.client.post('/api/conversions/create/', CONVERSION_CREATE_DATA, format='json')
        self.assertEqual(response.status_code, 201)

    @patch('apps.usage.rate_limiter.rate_limiter.check_rate_limit', return_value=(True, 50, 0, 9999999999))
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_user_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_global_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.can_start_conversion', return_value=(True, None, None))
    def test_conversion_create_quota_check(self, mock_concurrent, mock_global, mock_user, mock_rate):
        limits = UsageLimit.get_for_plan('free')
        limits.max_daily_conversions = 1
        limits.save()

        self.client.force_authenticate(user=self.user)

        response1 = self.client.post('/api/conversions/create/', {
            'original_filename': 'test1.pdf',
            'original_format': 'pdf',
            'target_format': 'docx',
            'file_size': 1024,
        }, format='json')
        self.assertEqual(response1.status_code, 201)

        response2 = self.client.post('/api/conversions/create/', {
            'original_filename': 'test2.pdf',
            'original_format': 'pdf',
            'target_format': 'docx',
            'file_size': 1024,
        }, format='json')
        self.assertEqual(response2.status_code, 429)
        import json
        body = json.loads(response2.content)
        self.assertIn('QUOTA_EXCEEDED', body['error']['code'])

    @patch('apps.usage.rate_limiter.rate_limiter.check_rate_limit', return_value=(True, 50, 0, 9999999999))
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_user_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_global_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.can_start_conversion', return_value=(True, None, None))
    def test_user_isolation_quota(self, mock_concurrent, mock_global, mock_user, mock_rate):
        other_user = User.objects.create_user(
            username='other', email='other@example.com', password='otherpass123'
        )

        self.client.force_authenticate(user=self.user)
        response = self.client.post('/api/conversions/create/', CONVERSION_CREATE_DATA, format='json')
        self.assertEqual(response.status_code, 201)

        self.client.force_authenticate(user=other_user)
        response = self.client.get('/api/usage/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['daily']['used'], 0)

    @patch('apps.usage.rate_limiter.rate_limiter.check_rate_limit', return_value=(True, 50, 0, 9999999999))
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_user_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.get_global_active_count', return_value=0)
    @patch('apps.usage.rate_limiter.concurrency_tracker.can_start_conversion', return_value=(True, None, None))
    def test_client_provided_user_id_not_trusted(self, mock_concurrent, mock_global, mock_user, mock_rate):
        self.client.force_authenticate(user=self.user)
        response = self.client.post('/api/conversions/create/', CONVERSION_CREATE_DATA, format='json')
        self.assertEqual(response.status_code, 201)
        job = ConversionJob.objects.get(conversion_id=response.data['conversion_id'])
        self.assertEqual(job.user, self.user)
