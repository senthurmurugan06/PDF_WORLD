"""
PDFWorld Operations - Comprehensive Test Suite

Covers:
- TASK 39: Observability Tests
- TASK 40: Failure Injection Tests
- TASK 41: Security Tests (Observability)
- TASK 42: Load/Stress Observability
- Additional: Error codes, notifications, circuit breaker concurrency
"""

import json
import logging
import time
import threading
from datetime import datetime, timezone, timedelta
from unittest.mock import patch, MagicMock

from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status

from apps.monitoring.metrics import MetricsCollector, metrics
from apps.monitoring.logging_config import StructuredFormatter
from apps.monitoring.middleware import get_request_id, set_request_id, generate_request_id
from apps.monitoring.models import AlertRecord
from apps.jobs.models import Job
from apps.operations.notifications import (
    NotificationManager, ConsoleNotificationProvider, WebhookNotificationProvider,
    notification_manager,
)
from apps.operations.error_codes import (
    ErrorCode, ERROR_STATUS_CODES, ERROR_MESSAGES, get_error_response,
)
from apps.operations.degradation import (
    CircuitBreaker, CircuitBreakerRegistry, circuit_registry, CircuitState,
)


# ─────────────────────────────────────────────────────────────
# TASK 39: Observability Tests
# ─────────────────────────────────────────────────────────────

class TestHealthEndpointStructure(TestCase):
    """Test 1: Health endpoint returns correct structure"""

    def setUp(self):
        self.client = APIClient()

    @patch('apps.monitoring.health_checks.check_database')
    def test_health_endpoint_structure(self, mock_db):
        mock_db.return_value = {
            'status': 'healthy',
            'latency_ms': 5.0,
            'message': 'Database responding',
        }
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)
        data = response.data
        self.assertIn('status', data)
        self.assertIn('service', data)
        self.assertIn('timestamp', data)
        self.assertIn('checks', data)
        self.assertIn('database', data['checks'])
        self.assertEqual(data['service'], 'pdfworld-api')


class TestReadinessEndpointStructure(TestCase):
    """Test 2: Readiness endpoint returns correct structure"""

    def setUp(self):
        self.client = APIClient()

    @patch('apps.monitoring.health_checks.check_redis')
    @patch('apps.monitoring.health_checks.check_database')
    def test_readiness_endpoint_structure(self, mock_db, mock_redis):
        mock_db.return_value = {'status': 'healthy', 'latency_ms': 3.0, 'message': 'ok'}
        mock_redis.return_value = {'status': 'healthy', 'latency_ms': 2.0, 'message': 'ok'}
        response = self.client.get('/api/health/ready/')
        self.assertIn(response.status_code, [200, 503])
        data = response.data
        self.assertIn('status', data)
        self.assertIn('checks', data)
        self.assertIn('database', data['checks'])
        self.assertIn('redis', data['checks'])
        self.assertIn(data['status'], ['ready', 'not_ready'])


class TestLivenessEndpointStructure(TestCase):
    """Test 3: Liveness endpoint returns correct structure"""

    def setUp(self):
        self.client = APIClient()

    def test_liveness_endpoint_structure(self):
        response = self.client.get('/api/health/live/')
        self.assertEqual(response.status_code, 200)
        data = response.data
        self.assertIn('status', data)
        self.assertIn('service', data)
        self.assertIn('message', data)
        self.assertIn('timestamp', data)
        self.assertEqual(data['status'], 'healthy')


class TestRequestIDGeneration(TestCase):
    """Test 4: Request ID is generated and propagated"""

    def test_generate_request_id_returns_string(self):
        rid = generate_request_id()
        self.assertIsInstance(rid, str)
        self.assertEqual(len(rid), 16)

    def test_generate_request_id_unique(self):
        ids = {generate_request_id() for _ in range(100)}
        self.assertEqual(len(ids), 100)

    def test_set_and_get_request_id(self):
        set_request_id('test-id-12345')
        self.assertEqual(get_request_id(), 'test-id-12345')
        set_request_id('')
        self.assertEqual(get_request_id(), '')

    def test_request_id_via_middleware(self):
        self.client = APIClient()
        response = self.client.get('/api/health/live/')
        self.assertIn('X-Request-ID', response)


class TestStructuredFormatterValidJSON(TestCase):
    """Test 5: Structured JSON formatter produces valid JSON"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_produces_valid_json(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='Test message', args=(), exc_info=None,
        )
        output = self.formatter.format(record)
        parsed = json.loads(output)
        self.assertIsInstance(parsed, dict)

    def test_multiple_log_entries_are_valid_json(self):
        for level in [logging.DEBUG, logging.INFO, logging.WARNING, logging.ERROR, logging.CRITICAL]:
            record = logging.LogRecord(
                name='test', level=level, pathname='test.py',
                lineno=1, msg='Test message at level %s', args=(level,), exc_info=None,
            )
            output = self.formatter.format(record)
            parsed = json.loads(output)
            self.assertIsInstance(parsed, dict)


class TestStructuredFormatterRequiredFields(TestCase):
    """Test 6: Structured formatter includes required fields"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_includes_timestamp(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='Test', args=(), exc_info=None,
        )
        output = json.loads(self.formatter.format(record))
        self.assertIn('timestamp', output)
        datetime.fromisoformat(output['timestamp'].replace('Z', '+00:00'))

    def test_includes_level(self):
        record = logging.LogRecord(
            name='test', level=logging.WARNING, pathname='test.py',
            lineno=1, msg='Test', args=(), exc_info=None,
        )
        output = json.loads(self.formatter.format(record))
        self.assertEqual(output['level'], 'WARNING')

    def test_includes_service(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='Test', args=(), exc_info=None,
        )
        output = json.loads(self.formatter.format(record))
        self.assertEqual(output['service'], 'pdfworld-api')

    def test_includes_message(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='User logged in', args=(), exc_info=None,
        )
        output = json.loads(self.formatter.format(record))
        self.assertEqual(output['message'], 'User logged in')

    def test_includes_module_function_line(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=42, msg='Test', args=(), exc_info=None,
        )
        record.module = 'test_module'
        record.funcName = 'test_function'
        output = json.loads(self.formatter.format(record))
        self.assertIn('module', output)
        self.assertIn('function', output)
        self.assertIn('line', output)


class TestStructuredFormatterRedaction(TestCase):
    """Test 7: Structured formatter redacts sensitive fields"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_password_redacted_in_sanitize(self):
        data = {'password': 'super_secret_123', 'message': 'Login attempt'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['password'], '***REDACTED***')

    def test_token_redacted_in_sanitize(self):
        data = {'token': 'eyJhbGciOiJIUzI1NiJ9.secret', 'message': 'Token refresh'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['token'], '***REDACTED***')

    def test_api_key_redacted_in_sanitize(self):
        data = {'api_key': 'sk_live_abc123xyz', 'message': 'API call'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['api_key'], '***REDACTED***')

    def test_secret_redacted_in_sanitize(self):
        data = {'secret': 'my_secret_value', 'message': 'Config loaded'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['secret'], '***REDACTED***')

    def test_non_sensitive_fields_not_redacted(self):
        data = {'job_id': 'abc-123', 'user_id': 42, 'message': 'Job started'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['job_id'], 'abc-123')
        self.assertEqual(sanitized['user_id'], 42)

    def test_sanitize_method_redacts_any_dict(self):
        data = {'password': 'secret', 'token': 'xyz', 'normal': 'value'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['password'], '***REDACTED***')
        self.assertEqual(sanitized['token'], '***REDACTED***')
        self.assertEqual(sanitized['normal'], 'value')

    def test_sanitize_nested_redaction(self):
        data = {'user': {'password': 'pw123', 'name': 'test'}, 'api_key': 'key123'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['user']['password'], '***REDACTED***')
        self.assertEqual(sanitized['user']['name'], 'test')
        self.assertEqual(sanitized['api_key'], '***REDACTED***')


class TestMetricsEndpointPrometheus(TestCase):
    """Test 8: Metrics endpoint returns Prometheus format"""

    def setUp(self):
        self.client = APIClient()

    def test_metrics_returns_prometheus_format(self):
        metrics.increment('api_requests_total', method='GET', endpoint='/api/test', status='200')
        response = self.client.get('/api/metrics/')
        self.assertEqual(response.status_code, 200)
        content = response.content.decode('utf-8')
        self.assertIn('# HELP', content)
        self.assertIn('# TYPE', content)
        self.assertIn('pdfworld_uptime_seconds', content)


class TestMetricsJSONEndpoint(TestCase):
    """Test 9: Metrics JSON endpoint returns correct structure"""

    def setUp(self):
        self.client = APIClient()

    def test_metrics_json_structure(self):
        response = self.client.get('/api/metrics/json/')
        self.assertEqual(response.status_code, 200)
        data = response.data
        self.assertIn('uptime_seconds', data)
        self.assertIn('counters', data)
        self.assertIn('histograms', data)
        self.assertIn('gauges', data)


class TestErrorResponseFormat(TestCase):
    """Test 10: Error response format matches standard"""

    def test_error_response_has_required_fields(self):
        response = get_error_response(ErrorCode.FILE_NOT_FOUND, request_id='req-123')
        self.assertIn('error', response)
        self.assertIn('code', response['error'])
        self.assertIn('message', response['error'])
        self.assertIn('request_id', response['error'])
        self.assertEqual(response['error']['code'], 'FILE_NOT_FOUND')
        self.assertEqual(response['error']['request_id'], 'req-123')

    def test_error_response_without_request_id(self):
        response = get_error_response(ErrorCode.INTERNAL_ERROR)
        self.assertIn('error', response)
        self.assertNotIn('request_id', response['error'])

    def test_error_response_with_details(self):
        response = get_error_response(ErrorCode.QUOTA_EXCEEDED, details={'limit': 100, 'used': 105})
        self.assertIn('details', response['error'])
        self.assertEqual(response['error']['details']['limit'], 100)


class TestQueueDepthTracking(TestCase):
    """Test 11: Queue depth is tracked"""

    def test_record_queue_depth(self):
        metrics.record_queue_depth('conversion', 42)
        self.assertEqual(metrics.get_gauge('queue_depth_conversion'), 42)

    def test_multiple_queue_depths(self):
        metrics.record_queue_depth('default', 10)
        metrics.record_queue_depth('conversion', 25)
        metrics.record_queue_depth('ocr', 5)
        self.assertEqual(metrics.get_gauge('queue_depth_default'), 10)
        self.assertEqual(metrics.get_gauge('queue_depth_conversion'), 25)
        self.assertEqual(metrics.get_gauge('queue_depth_ocr'), 5)


class TestWorkerCountTracking(TestCase):
    """Test 12: Worker count is tracked"""

    def test_record_worker_count(self):
        metrics.record_worker_count(active=8, total=10)
        self.assertEqual(metrics.get_gauge('celery_workers_active'), 8)
        self.assertEqual(metrics.get_gauge('celery_workers_total'), 10)

    def test_worker_count_zero(self):
        metrics.record_worker_count(active=0, total=0)
        self.assertEqual(metrics.get_gauge('celery_workers_active'), 0)
        self.assertEqual(metrics.get_gauge('celery_workers_total'), 0)


class TestConversionMetricsRecording(TestCase):
    """Test 13: Conversion metrics are recorded"""

    def setUp(self):
        metrics._counters.clear()
        metrics._histograms.clear()
        metrics._gauges.clear()

    def test_record_conversion_success(self):
        metrics.record_conversion(job_type='PDF_TO_WORD', status='COMPLETED', duration_ms=1500.0, engine='libreoffice')
        self.assertEqual(metrics.get_counter('conversions_total'), 1)

    def test_record_conversion_failure(self):
        metrics.record_conversion(job_type='PDF_TO_EXCEL', status='FAILED', duration_ms=500.0)
        self.assertEqual(metrics.get_counter('conversion_failures_total'), 1)

    def test_record_conversion_histogram(self):
        metrics.observe('test_conversion_duration', 200.0)
        hist = metrics.get_histogram('test_conversion_duration')
        self.assertEqual(hist['count'], 1)
        self.assertAlmostEqual(hist['sum'], 200.0)


# ─────────────────────────────────────────────────────────────
# TASK 40: Failure Injection Tests
# ─────────────────────────────────────────────────────────────

class TestCircuitBreakerOpensAfterThreshold(TestCase):
    """Test 14: Circuit breaker opens after threshold failures"""

    def test_opens_after_failures(self):
        cb = CircuitBreaker('test-service', failure_threshold=3, recovery_timeout=60)
        for _ in range(3):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)

    def test_does_not_open_below_threshold(self):
        cb = CircuitBreaker('test-service', failure_threshold=5, recovery_timeout=60)
        for _ in range(4):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.CLOSED)

    def test_open_state_rejects_requests(self):
        cb = CircuitBreaker('test-service', failure_threshold=2, recovery_timeout=60)
        for _ in range(2):
            cb.record_failure()
        self.assertFalse(cb.allow_request())


class TestCircuitBreakerRecoveryAfterTimeout(TestCase):
    """Test 15: Circuit breaker recovers after timeout"""

    def test_transitions_to_half_open_after_timeout(self):
        cb = CircuitBreaker('test-service', failure_threshold=2, recovery_timeout=1)
        for _ in range(2):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)
        time.sleep(1.1)
        self.assertEqual(cb.state, CircuitState.HALF_OPEN)

    def test_half_open_allows_requests(self):
        cb = CircuitBreaker('test-service', failure_threshold=2, recovery_timeout=1)
        for _ in range(2):
            cb.record_failure()
        time.sleep(1.1)
        self.assertTrue(cb.allow_request())


class TestCircuitBreakerHalfOpen(TestCase):
    """Test 16: Circuit breaker half-open state"""

    def test_half_open_closes_on_success(self):
        cb = CircuitBreaker('test-service', failure_threshold=2, recovery_timeout=1, half_open_max=2)
        for _ in range(2):
            cb.record_failure()
        time.sleep(1.1)
        self.assertEqual(cb.state, CircuitState.HALF_OPEN)
        cb.record_success()
        cb.record_success()
        self.assertEqual(cb.state, CircuitState.CLOSED)

    def test_half_open_opens_on_failure(self):
        cb = CircuitBreaker('test-service', failure_threshold=2, recovery_timeout=1, half_open_max=3)
        for _ in range(2):
            cb.record_failure()
        time.sleep(1.1)
        self.assertEqual(cb.state, CircuitState.HALF_OPEN)
        cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)


class TestCircuitBreakerReset(TestCase):
    """Test 17: Circuit breaker reset"""

    def test_reset_clears_state(self):
        cb = CircuitBreaker('test-service', failure_threshold=2, recovery_timeout=60)
        for _ in range(3):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)
        cb.reset()
        self.assertEqual(cb.state, CircuitState.CLOSED)
        self.assertEqual(cb._failure_count, 0)

    def test_reset_all_breakers(self):
        registry = CircuitBreakerRegistry()
        cb1 = registry.get_or_create('svc1', failure_threshold=1)
        cb2 = registry.get_or_create('svc2', failure_threshold=1)
        cb1.record_failure()
        cb2.record_failure()
        self.assertEqual(cb1.state, CircuitState.OPEN)
        self.assertEqual(cb2.state, CircuitState.OPEN)
        registry.reset_all()
        self.assertEqual(cb1.state, CircuitState.CLOSED)
        self.assertEqual(cb2.state, CircuitState.CLOSED)


class TestDegradationStatusReturnsAllBreakers(TestCase):
    """Test 18: Degradation status returns all breakers"""

    def test_get_all_status(self):
        registry = CircuitBreakerRegistry()
        registry.get_or_create('db', failure_threshold=5)
        registry.get_or_create('redis', failure_threshold=3)
        registry.get_or_create('celery', failure_threshold=3)
        status = registry.get_all_status()
        self.assertIn('db', status)
        self.assertIn('redis', status)
        self.assertIn('celery', status)
        for name in ['db', 'redis', 'celery']:
            self.assertIn('state', status[name])
            self.assertIn('failure_count', status[name])
            self.assertIn('failure_threshold', status[name])


class TestNotificationManagerSendsToProviders(TestCase):
    """Test 19: Notification manager sends to providers"""

    def test_send_to_console_provider(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        results = mgr.send('Test', 'Hello', severity='info')
        self.assertIn('ConsoleNotificationProvider', results)
        self.assertTrue(results['ConsoleNotificationProvider'])

    def test_send_to_multiple_providers(self):
        mgr = NotificationManager()
        console1 = ConsoleNotificationProvider()
        webhook = WebhookNotificationProvider(url='')  # Different type
        mgr.add_provider(console1)
        mgr.add_provider(webhook)
        results = mgr.send('Test', 'Hello')
        self.assertGreaterEqual(len(results), 1)

    def test_unavailable_provider_returns_false(self):
        mgr = NotificationManager()
        webhook = WebhookNotificationProvider(url='')
        mgr.add_provider(webhook)
        results = mgr.send('Test', 'Hello')
        self.assertIn('WebhookNotificationProvider', results)
        self.assertFalse(results['WebhookNotificationProvider'])

    def test_send_alert_uses_dedup_key(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        results = mgr.send_alert('HIGH_MEMORY', 'Memory at 90%')
        self.assertIn('ConsoleNotificationProvider', results)
        second = mgr.send_alert('HIGH_MEMORY', 'Memory at 95%')
        self.assertEqual(second, {})

    def test_send_recovery(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        results = mgr.send_recovery('HIGH_MEMORY', 'Memory back to normal')
        self.assertIn('ConsoleNotificationProvider', results)
        self.assertTrue(results['ConsoleNotificationProvider'])


class TestNotificationDeduplicationCooldown(TestCase):
    """Test 20: Notification deduplication/cooldown"""

    def test_dedup_within_cooldown(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        mgr.set_cooldown(600)
        first = mgr.send('Alert', 'msg', dedup_key='dedup-test')
        self.assertIn('ConsoleNotificationProvider', first)
        second = mgr.send('Alert', 'msg', dedup_key='dedup-test')
        self.assertEqual(second, {})

    def test_dedup_after_cooldown(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        mgr.set_cooldown(0)
        first = mgr.send('Alert', 'msg', dedup_key='dedup-expire')
        self.assertIn('ConsoleNotificationProvider', first)
        second = mgr.send('Alert', 'msg', dedup_key='dedup-expire')
        self.assertIn('ConsoleNotificationProvider', second)

    def test_different_dedup_keys_independent(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        mgr.set_cooldown(600)
        r1 = mgr.send('Alert', 'msg', dedup_key='key-a')
        r2 = mgr.send('Alert', 'msg', dedup_key='key-b')
        self.assertIn('ConsoleNotificationProvider', r1)
        self.assertIn('ConsoleNotificationProvider', r2)


# ─────────────────────────────────────────────────────────────
# TASK 41: Security Tests (Observability)
# ─────────────────────────────────────────────────────────────

class TestHealthNoSecrets(TestCase):
    """Test 21: Health endpoint does NOT expose secrets"""

    def setUp(self):
        self.client = APIClient()

    @patch('apps.monitoring.health_checks.check_database')
    def test_health_no_secrets_in_response(self, mock_db):
        mock_db.return_value = {'status': 'healthy', 'latency_ms': 3.0, 'message': 'ok'}
        response = self.client.get('/api/health/')
        content = json.dumps(response.data).lower()
        secret_terms = ['password', 'secret', 'api_key', 'token', 'jwt_secret',
                        'supabase_service_role_key', 'redis_password', 'database_url']
        for term in secret_terms:
            self.assertNotIn(term, content)

    def test_liveness_no_secrets(self):
        response = self.client.get('/api/health/live/')
        content = json.dumps(response.data).lower()
        self.assertNotIn('password', content)
        self.assertNotIn('secret', content)
        self.assertNotIn('token', content)


class TestMetricsNoUserData(TestCase):
    """Test 22: Metrics endpoint does NOT expose user data"""

    def setUp(self):
        self.client = APIClient()

    def test_metrics_no_user_ids(self):
        metrics.increment('api_requests_total', method='GET', endpoint='/api/test', status='200')
        response = self.client.get('/api/metrics/')
        content = response.content.decode('utf-8')
        self.assertNotIn('user_id', content)
        self.assertNotIn('email', content)

    def test_metrics_json_no_user_data(self):
        response = self.client.get('/api/metrics/json/')
        content = json.dumps(response.data).lower()
        self.assertNotIn('user_id', content)
        self.assertNotIn('email', content)
        self.assertNotIn('password', content)


class TestAdminEndpointsRequireAdminAuth(TestCase):
    """Test 23: Admin endpoints require admin auth"""

    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_superuser('admin', 'admin@test.com', 'password')
        self.normal_user = User.objects.create_user('normal', 'normal@test.com', 'password')

    def test_admin_health_unauthenticated(self):
        response = self.client.get('/api/admin/health/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    def test_admin_health_normal_user(self):
        self.client.force_authenticate(user=self.normal_user)
        response = self.client.get('/api/admin/health/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_health_admin_user(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/admin/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_admin_metrics_unauthenticated(self):
        response = self.client.get('/api/admin/metrics/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    def test_admin_jobs_unauthenticated(self):
        response = self.client.get('/api/admin/jobs/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    def test_admin_workers_unauthenticated(self):
        response = self.client.get('/api/admin/workers/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    def test_admin_audit_log_unauthenticated(self):
        response = self.client.get('/api/admin/audit-log/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])

    def test_admin_alerts_unauthenticated(self):
        response = self.client.get('/api/admin/alerts/')
        self.assertIn(response.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED])


class TestLogRedactionPasswords(TestCase):
    """Test 24: Log redaction removes passwords"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_password_in_message_not_logged(self):
        data = {'password': 'hunter2', 'message': 'User login'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized.get('password'), '***REDACTED***')
        self.assertEqual(sanitized.get('message'), 'User login')

    def test_nested_dict_password_redacted(self):
        data = {'data': {'password': 'secret123', 'username': 'admin'}}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['data']['password'], '***REDACTED***')
        self.assertEqual(sanitized['data']['username'], 'admin')


class TestLogRedactionTokens(TestCase):
    """Test 25: Log redaction removes tokens"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_access_token_redacted(self):
        data = {'access_token': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload', 'message': 'Token refresh'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['access_token'], '***REDACTED***')
        self.assertEqual(sanitized['message'], 'Token refresh')

    def test_refresh_token_redacted(self):
        data = {'refresh_token': 'rt_abcdef123456', 'message': 'Refresh'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['refresh_token'], '***REDACTED***')

    def test_authorization_header_redacted(self):
        data = {'authorization': 'Bearer eyJhbGciOiJIUzI1NiJ9', 'message': 'Auth check'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['authorization'], '***REDACTED***')


class TestLogRedactionAPIKeys(TestCase):
    """Test 26: Log redaction removes API keys"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_supabase_key_redacted(self):
        data = {'supabase_service_role_key': 'eyJhbGciOiJIUzI1NiJ9.supabase', 'message': 'Storage init'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['supabase_service_role_key'], '***REDACTED***')

    def test_jwt_secret_redacted(self):
        data = {'jwt_secret': 'super_secret_jwt_key', 'message': 'JWT config'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['jwt_secret'], '***REDACTED***')

    def test_key_field_redacted(self):
        data = {'key': 'some_api_key_value', 'message': 'Key usage'}
        sanitized = self.formatter._sanitize(data)
        self.assertEqual(sanitized['key'], '***REDACTED***')


class TestErrorResponsesNoStackTrace(TestCase):
    """Test 27: Error responses don't leak stack traces"""

    def test_standard_error_no_traceback(self):
        response = get_error_response(ErrorCode.INTERNAL_ERROR)
        content = json.dumps(response)
        self.assertNotIn('Traceback', content)
        self.assertNotIn('File \"', content)
        self.assertNotIn('line ', content)

    def test_error_message_is_safe(self):
        for code in ErrorCode:
            response = get_error_response(code)
            content = json.dumps(response)
            self.assertNotIn('Traceback', content)
            self.assertNotIn('raise ', content)
            self.assertNotIn('import ', content)

    def test_error_response_with_details_no_stack(self):
        response = get_error_response(
            ErrorCode.CONVERSION_FAILED,
            details={'reason': 'timeout'},
        )
        content = json.dumps(response)
        self.assertNotIn('Traceback', content)
        self.assertNotIn('stacktrace', content.lower())


class TestStructuredFormatterNoFileContents(TestCase):
    """Test 28: Structured formatter doesn't log file contents"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_file_content_attribute_not_logged(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='Processing file', args=(), exc_info=None,
        )
        record.file_content = b'%PDF-1.4 binary content here'
        output = json.loads(self.formatter.format(record))
        self.assertNotIn('file_content', output)

    def test_raw_data_attribute_not_logged(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='File data', args=(), exc_info=None,
        )
        record.raw_data = b'Some binary data'
        output = json.loads(self.formatter.format(record))
        self.assertNotIn('raw_data', output)


class TestStructuredFormatterNoDocumentData(TestCase):
    """Test 29: Structured formatter doesn't log document data"""

    def setUp(self):
        self.formatter = StructuredFormatter()

    def test_document_content_not_logged(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='OCR processing', args=(), exc_info=None,
        )
        record.document_content = 'Extracted text from PDF...'
        output = json.loads(self.formatter.format(record))
        self.assertNotIn('document_content', output)

    def test_ocr_text_not_logged(self):
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='OCR result', args=(), exc_info=None,
        )
        record.ocr_text = 'Page 1: Lorem ipsum dolor sit amet...'
        output = json.loads(self.formatter.format(record))
        self.assertNotIn('ocr_text', output)


# ─────────────────────────────────────────────────────────────
# TASK 42: Load/Stress Observability
# ─────────────────────────────────────────────────────────────

class TestMetricsCollectorThreadSafety(TestCase):
    """Test 30: Metrics collector is thread-safe under concurrent access"""

    def test_concurrent_increments(self):
        m = MetricsCollector()
        m._initialized = False
        collector = MetricsCollector()
        collector._counters.clear()

        errors = []

        def increment_worker(name, count):
            try:
                for _ in range(count):
                    collector.increment(name)
            except Exception as e:
                errors.append(e)

        threads = []
        for _ in range(10):
            t = threading.Thread(target=increment_worker, args=('concurrent_test', 1000))
            threads.append(t)
            t.start()

        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        total = collector.get_counter('concurrent_test')
        self.assertEqual(total, 10000)

    def test_concurrent_histogram_observations(self):
        collector = MetricsCollector()
        collector._histograms.clear()
        errors = []

        def observe_worker(count):
            try:
                for _ in range(count):
                    collector.observe('latency_test', 1.5)
            except Exception as e:
                errors.append(e)

        threads = []
        for _ in range(8):
            t = threading.Thread(target=observe_worker, args=(500,))
            threads.append(t)
            t.start()

        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        hist = collector.get_histogram('latency_test')
        self.assertEqual(hist['count'], 4000)

    def test_concurrent_gauge_operations(self):
        collector = MetricsCollector()
        errors = []

        def gauge_worker(start_val):
            try:
                for i in range(100):
                    collector.set_gauge('stress_gauge', start_val + i)
            except Exception as e:
                errors.append(e)

        threads = []
        for i in range(5):
            t = threading.Thread(target=gauge_worker, args=(i * 100,))
            threads.append(t)
            t.start()

        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        val = collector.get_gauge('stress_gauge')
        self.assertIsInstance(val, (int, float))


class TestMetricsCollectorHighVolume(TestCase):
    """Test 31: Metrics collector handles high volume"""

    def test_high_volume_increments(self):
        collector = MetricsCollector()
        collector._counters.clear()

        for i in range(10000):
            collector.increment('volume_test', method='GET', endpoint=f'/api/{i % 100}', status='200')

        total = collector.get_counter('volume_test')
        self.assertEqual(total, 10000)

    def test_high_volume_histograms(self):
        collector = MetricsCollector()
        collector._histograms.clear()

        for i in range(5000):
            collector.observe('volume_latency', float(i))

        hist = collector.get_histogram('volume_latency')
        self.assertEqual(hist['count'], 5000)
        self.assertAlmostEqual(hist['sum'], sum(range(5000)))

    def test_high_volume_mix(self):
        collector = MetricsCollector()
        collector._counters.clear()
        collector._histograms.clear()
        collector._gauges.clear()

        for i in range(1000):
            collector.increment('mix_counter')
            collector.observe('mix_histogram', float(i) * 0.1)
            collector.set_gauge('mix_gauge', float(i))

        self.assertEqual(collector.get_counter('mix_counter'), 1000)
        self.assertEqual(collector.get_histogram('mix_histogram')['count'], 1000)
        self.assertEqual(collector.get_gauge('mix_gauge'), 999.0)


class TestCircuitBreakerRapidFailure(TestCase):
    """Test 32: Circuit breaker under rapid failure"""

    def test_rapid_failure_opens_circuit(self):
        cb = CircuitBreaker('rapid-test', failure_threshold=100, recovery_timeout=60)
        for _ in range(150):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)
        self.assertFalse(cb.allow_request())

    def test_rapid_failure_and_success_interleaved(self):
        cb = CircuitBreaker('interleave-test', failure_threshold=10, recovery_timeout=60)
        for _ in range(5):
            cb.record_failure()
            cb.record_success()
        self.assertEqual(cb.state, CircuitState.CLOSED)
        for _ in range(15):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)

    def test_many_failures_then_reset(self):
        cb = CircuitBreaker('many-fail', failure_threshold=3, recovery_timeout=60)
        for _ in range(100):
            cb.record_failure()
        self.assertEqual(cb.state, CircuitState.OPEN)
        cb.reset()
        self.assertEqual(cb.state, CircuitState.CLOSED)
        self.assertTrue(cb.allow_request())


class TestNotificationManagerRapidAlerts(TestCase):
    """Test 33: Notification manager under rapid alerts"""

    def test_rapid_alerts_with_cooldown(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        mgr.set_cooldown(600)

        results = []
        for i in range(50):
            r = mgr.send_alert('RAPID_TEST', f'Alert {i}')
            results.append(r)

        sent_count = sum(1 for r in results if r)
        self.assertGreater(sent_count, 0)
        self.assertLessEqual(sent_count, 2)

    def test_rapid_different_dedup_keys(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        mgr.set_cooldown(600)

        results = []
        for i in range(20):
            alert_type = f'TYPE_{i % 5}'
            r = mgr.send_alert(alert_type, f'Alert {i}')
            results.append(r)

        sent_count = sum(1 for r in results if r)
        self.assertEqual(sent_count, 5)

    def test_rapid_recovery_after_failure(self):
        mgr = NotificationManager()
        console = ConsoleNotificationProvider()
        mgr.add_provider(console)
        mgr.set_cooldown(0)

        for _ in range(100):
            mgr.send_alert('FAIL_STORM', 'Something is wrong')

        mgr.set_cooldown(600)
        recovery = mgr.send_recovery('FAIL_STORM', 'Back to normal')
        self.assertIn('ConsoleNotificationProvider', recovery)


# ─────────────────────────────────────────────────────────────
# Additional Tests
# ─────────────────────────────────────────────────────────────

class TestErrorCodeRegistry(TestCase):
    """Test 34: Error code registry has all codes"""

    def test_all_auth_codes_present(self):
        auth_codes = [
            'AUTHENTICATION_FAILED', 'AUTHORIZATION_FAILED',
            'TOKEN_EXPIRED', 'TOKEN_INVALID', 'ACCOUNT_DISABLED',
        ]
        for code in auth_codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_all_file_codes_present(self):
        file_codes = [
            'FILE_TOO_LARGE', 'INVALID_FILE', 'UNSUPPORTED_FORMAT',
            'FILE_NOT_FOUND', 'FILE_EXPIRED', 'STORAGE_UNAVAILABLE',
            'PATH_TRAVERSAL_DETECTED', 'MALFORMED_FILE',
        ]
        for code in file_codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_all_conversion_codes_present(self):
        codes = ['CONVERSION_FAILED', 'CONVERSION_TIMEOUT', 'LIBREOFFICE_UNAVAILABLE',
                 'OUTPUT_INVALID', 'QUALITY_VALIDATION_FAILED']
        for code in codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_all_quota_codes_present(self):
        codes = ['QUOTA_EXCEEDED', 'DAILY_LIMIT_EXCEEDED', 'MONTHLY_LIMIT_EXCEEDED',
                 'STORAGE_LIMIT_EXCEEDED', 'CONCURRENT_LIMIT_EXCEEDED']
        for code in codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_all_job_codes_present(self):
        codes = ['JOB_NOT_FOUND', 'JOB_CANCELLED', 'JOB_EXPIRED',
                 'WORKER_UNAVAILABLE', 'QUEUE_OVERLOADED']
        for code in codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_all_billing_codes_present(self):
        codes = ['PAYMENT_FAILED', 'SUBSCRIPTION_REQUIRED', 'PLAN_NOT_FOUND',
                 'CHECKOUT_FAILED', 'WEBHOOK_VERIFICATION_FAILED']
        for code in codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_rate_limit_code(self):
        self.assertIn(ErrorCode.RATE_LIMITED, ErrorCode)

    def test_security_codes_present(self):
        codes = ['BLOCKED', 'IDOR_ATTEMPT', 'MALFORMED_REQUEST']
        for code in codes:
            self.assertIn(ErrorCode(code), ErrorCode)

    def test_system_codes_present(self):
        codes = ['INTERNAL_ERROR', 'SERVICE_UNAVAILABLE', 'DATABASE_UNAVAILABLE', 'REDIS_UNAVAILABLE']
        for code in codes:
            self.assertIn(ErrorCode(code), ErrorCode)


class TestErrorStatusCodeMapping(TestCase):
    """Test 35: Error status code mapping is complete"""

    def test_every_error_code_has_status_mapping(self):
        for code in ErrorCode:
            self.assertIn(code, ERROR_STATUS_CODES,
                          f'{code.value} missing from ERROR_STATUS_CODES')

    def test_auth_errors_are_401_or_403(self):
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.AUTHENTICATION_FAILED], 401)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.AUTHORIZATION_FAILED], 403)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.TOKEN_EXPIRED], 401)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.TOKEN_INVALID], 401)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.ACCOUNT_DISABLED], 403)

    def test_file_errors_are_4xx(self):
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.FILE_TOO_LARGE], 413)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.INVALID_FILE], 400)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.UNSUPPORTED_FORMAT], 400)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.FILE_NOT_FOUND], 404)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.FILE_EXPIRED], 410)

    def test_quota_errors_are_429(self):
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.QUOTA_EXCEEDED], 429)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.DAILY_LIMIT_EXCEEDED], 429)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.MONTHLY_LIMIT_EXCEEDED], 429)

    def test_internal_errors_are_5xx(self):
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.INTERNAL_ERROR], 500)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.SERVICE_UNAVAILABLE], 503)
        self.assertEqual(ERROR_STATUS_CODES[ErrorCode.DATABASE_UNAVAILABLE], 503)


class TestErrorMessagesUserSafe(TestCase):
    """Test 36: Error messages are user-safe (no technical details)"""

    def test_no_traceback_in_messages(self):
        for code in ErrorCode:
            msg = ERROR_MESSAGES.get(code, '')
            self.assertNotIn('Traceback', msg, f'{code.value} message contains traceback')
            self.assertNotIn('File \"', msg, f'{code.value} message contains file path')
            self.assertNotIn('raise ', msg, f'{code.value} message contains raise')
            self.assertNotIn('import ', msg, f'{code.value} message contains import')

    def test_no_internals_in_messages(self):
        for code in ErrorCode:
            msg = ERROR_MESSAGES.get(code, '')
            self.assertNotIn('SELECT ', msg, f'{code.value} message contains SQL')
            self.assertNotIn('INSERT ', msg, f'{code.value} message contains SQL')
            self.assertNotIn('stack', msg.lower(), f'{code.value} message contains stack')
            self.assertNotIn('exception', msg.lower(), f'{code.value} message contains exception')

    def test_messages_are_readable(self):
        for code in ErrorCode:
            msg = ERROR_MESSAGES.get(code, '')
            self.assertGreater(len(msg), 5, f'{code.value} message too short')
            self.assertTrue(msg[0].isupper() or msg[0] == "'", f'{code.value} message should start with capital')

    def test_all_codes_have_messages(self):
        for code in ErrorCode:
            self.assertIn(code, ERROR_MESSAGES, f'{code.value} missing from ERROR_MESSAGES')


class TestNotificationProviderConsoleAlwaysAvailable(TestCase):
    """Test 37: Notification providers: Console always available"""

    def test_console_provider_always_available(self):
        provider = ConsoleNotificationProvider()
        self.assertTrue(provider.is_available())

    def test_console_provider_send_always_succeeds(self):
        provider = ConsoleNotificationProvider()
        result = provider.send('Test', 'message', severity='info')
        self.assertTrue(result)

    def test_console_provider_all_severities(self):
        provider = ConsoleNotificationProvider()
        for severity in ['info', 'warning', 'error', 'critical']:
            result = provider.send('Test', f'msg {severity}', severity=severity)
            self.assertTrue(result)


class TestNotificationProviderWebhookAvailability(TestCase):
    """Test 38: Notification providers: Webhook availability check"""

    def test_webhook_with_url_is_available(self):
        provider = WebhookNotificationProvider(url='https://example.com/webhook')
        self.assertTrue(provider.is_available())

    def test_webhook_without_url_is_unavailable(self):
        provider = WebhookNotificationProvider(url='')
        self.assertFalse(provider.is_available())

    def test_webhook_none_url_is_unavailable(self):
        provider = WebhookNotificationProvider(url=None)
        self.assertFalse(provider.is_available())

    @patch('requests.post')
    def test_webhook_send_success(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.raise_for_status = MagicMock()
        mock_post.return_value = mock_resp
        provider = WebhookNotificationProvider(url='https://example.com/hook')
        result = provider.send('Test', 'Hello', severity='warning')
        self.assertTrue(result)
        mock_post.assert_called_once()

    @patch('requests.post')
    def test_webhook_send_failure(self, mock_post):
        mock_post.side_effect = Exception('Connection refused')
        provider = WebhookNotificationProvider(url='https://example.com/hook')
        result = provider.send('Test', 'Hello')
        self.assertFalse(result)


class TestCircuitBreakerConcurrentStateChanges(TestCase):
    """Test 39: Circuit breaker concurrent state changes"""

    def test_concurrent_failures_and_resets(self):
        cb = CircuitBreaker('concurrent-test', failure_threshold=5, recovery_timeout=60)
        errors = []

        def failure_worker():
            try:
                for _ in range(20):
                    cb.record_failure()
            except Exception as e:
                errors.append(e)

        def reset_worker():
            try:
                for _ in range(10):
                    cb.reset()
                    time.sleep(0.001)
            except Exception as e:
                errors.append(e)

        threads = []
        for _ in range(5):
            threads.append(threading.Thread(target=failure_worker))
            threads.append(threading.Thread(target=reset_worker))

        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        self.assertIn(cb.state, [CircuitState.CLOSED, CircuitState.OPEN])

    def test_concurrent_state_queries(self):
        cb = CircuitBreaker('concurrent-query', failure_threshold=3, recovery_timeout=60)
        cb.record_failure()
        cb.record_failure()
        results = []
        errors = []

        def query_state():
            try:
                for _ in range(100):
                    state = cb.state
                    results.append(state)
            except Exception as e:
                errors.append(e)

        threads = [threading.Thread(target=query_state) for _ in range(10)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        self.assertEqual(len(results), 1000)
        for r in results:
            self.assertIsInstance(r, CircuitState)

    def test_concurrent_success_and_failure(self):
        cb = CircuitBreaker('concurrent-mixed', failure_threshold=10, recovery_timeout=60)
        errors = []

        def success_worker():
            try:
                for _ in range(50):
                    cb.record_success()
            except Exception as e:
                errors.append(e)

        def failure_worker():
            try:
                for _ in range(50):
                    cb.record_failure()
            except Exception as e:
                errors.append(e)

        threads = []
        for _ in range(3):
            threads.append(threading.Thread(target=success_worker))
            threads.append(threading.Thread(target=failure_worker))

        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        status = cb.get_status()
        self.assertIn('state', status)
        self.assertIn('failure_count', status)

    def test_concurrent_allow_request(self):
        cb = CircuitBreaker('concurrent-allow', failure_threshold=3, recovery_timeout=60)
        errors = []
        results = []

        def allow_worker():
            try:
                for _ in range(200):
                    allowed = cb.allow_request()
                    results.append(allowed)
            except Exception as e:
                errors.append(e)

        threads = [threading.Thread(target=allow_worker) for _ in range(5)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        self.assertEqual(len(results), 1000)
        for r in results:
            self.assertIsInstance(r, bool)

    def test_concurrent_registry_operations(self):
        registry = CircuitBreakerRegistry()
        errors = []

        def create_and_use(name):
            try:
                cb = registry.get_or_create(name, failure_threshold=3)
                for _ in range(20):
                    cb.record_failure()
                    cb.record_success()
                status = cb.get_status()
            except Exception as e:
                errors.append(e)

        threads = []
        for i in range(10):
            t = threading.Thread(target=create_and_use, args=(f'svc_{i}',))
            threads.append(t)
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(len(errors), 0)
        all_status = registry.get_all_status()
        self.assertEqual(len(all_status), 10)
