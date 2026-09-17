"""
PDFWorld Monitoring - Tests

Comprehensive tests for health checks, metrics, correlation IDs, logging,
admin endpoints, and alerting.
"""

import json
import logging
import uuid
from unittest.mock import patch, MagicMock
from django.test import TestCase, TransactionTestCase, RequestFactory
from django.contrib.auth.models import User
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APIClient

from .models import AuditLog, AlertRecord, SystemEvent
from .metrics import MetricsCollector, metrics
from .middleware import CorrelationIDMiddleware, get_request_id, set_request_id, generate_request_id
from .health_checks import (
    check_database, check_redis, check_disk_space, check_memory,
    get_deep_health, get_readiness, get_liveness, HealthStatus,
)
from apps.jobs.models import Job


class CorrelationIDTests(TestCase):
    """Test correlation ID middleware"""

    def test_generate_request_id(self):
        rid = generate_request_id()
        self.assertEqual(len(rid), 16)

    def test_set_get_request_id(self):
        set_request_id('test-id-123')
        self.assertEqual(get_request_id(), 'test-id-123')

    def test_middleware_extracts_header(self):
        from django.http import HttpRequest, HttpResponse

        middleware = CorrelationIDMiddleware(lambda req: HttpResponse('ok'))
        request = HttpRequest()
        request.META['HTTP_X_REQUEST_ID'] = 'my-custom-id'
        request.method = 'GET'

        response = middleware(request)
        self.assertEqual(response['X-Request-ID'], 'my-custom-id')
        self.assertEqual(request.request_id, 'my-custom-id')

    def test_middleware_generates_id(self):
        from django.http import HttpRequest, HttpResponse

        middleware = CorrelationIDMiddleware(lambda req: HttpResponse('ok'))
        request = HttpRequest()
        request.method = 'GET'

        response = middleware(request)
        self.assertIn('X-Request-ID', response)
        self.assertEqual(len(response['X-Request-ID']), 16)


class MetricsCollectorTests(TestCase):
    """Test metrics collection"""

    def setUp(self):
        self.collector = MetricsCollector()
        # Reset state
        self.collector._counters.clear()
        self.collector._histograms.clear()
        self.collector._gauges.clear()

    def test_increment_counter(self):
        self.collector.increment('test_counter')
        self.collector.increment('test_counter')
        self.assertEqual(self.collector.get_counter('test_counter'), 2)

    def test_increment_with_labels(self):
        self.collector.increment('api_requests', method='GET', status='200')
        self.collector.increment('api_requests', method='POST', status='201')
        self.collector.increment('api_requests', method='GET', status='200')
        self.assertEqual(self.collector.get_counter('api_requests'), 3)

    def test_observe_histogram(self):
        self.collector.observe('conversion_duration', 1.5)
        self.collector.observe('conversion_duration', 2.5)
        hist = self.collector.get_histogram('conversion_duration')
        self.assertEqual(hist['count'], 2)
        self.assertAlmostEqual(hist['sum'], 4.0)

    def test_set_gauge(self):
        self.collector.set_gauge('queue_depth', 42)
        self.assertEqual(self.collector.get_gauge('queue_depth'), 42)

    def test_record_api_request(self):
        self.collector.record_api_request('GET', '/api/health/', 200, 15.5)
        self.assertEqual(self.collector.get_counter('api_requests_total'), 1)

    def test_record_conversion(self):
        self.collector.record_conversion('WORD_TO_PDF', 'COMPLETED', 1500, 'libreoffice')
        self.assertEqual(self.collector.get_counter('conversions_total'), 1)

    def test_record_error(self):
        self.collector.record_error('CONVERSION_FAILED', 'worker')
        self.assertEqual(self.collector.get_counter('errors_total'), 1)

    def test_prometheus_format(self):
        self.collector.increment('test_metric')
        output = self.collector.get_prometheus_format()
        self.assertIn('test_metric', output)
        self.assertIn('# HELP', output)
        self.assertIn('# TYPE', output)

    def test_get_all_metrics(self):
        self.collector.increment('counter1')
        self.collector.set_gauge('gauge1', 42.0)
        self.collector.observe('hist1', 1.0)

        all_metrics = self.collector.get_all_metrics()
        self.assertIn('uptime_seconds', all_metrics)
        self.assertIn('counters', all_metrics)
        self.assertIn('gauges', all_metrics)
        self.assertIn('histograms', all_metrics)


class HealthCheckTests(TestCase):
    """Test health check functions"""

    def test_check_database_healthy(self):
        result = check_database()
        self.assertEqual(result['status'], HealthStatus.HEALTHY)
        self.assertIn('latency_ms', result)

    def test_check_disk_space(self):
        result = check_disk_space()
        self.assertIn('status', result)
        self.assertIn('usage_pct', result)

    def test_check_memory(self):
        result = check_memory()
        self.assertIn('status', result)

    def test_get_liveness(self):
        result = get_liveness()
        self.assertEqual(result['status'], HealthStatus.HEALTHY)

    def test_get_readiness(self):
        result = get_readiness()
        self.assertIn('status', result)
        self.assertIn('checks', result)
        self.assertIn('database', result['checks'])
        self.assertIn('redis', result['checks'])

    def test_get_deep_health(self):
        result = get_deep_health()
        self.assertIn('status', result)
        self.assertIn('checks', result)
        self.assertIn('database', result['checks'])
        self.assertIn('redis', result['checks'])
        self.assertIn('disk', result['checks'])
        self.assertIn('memory', result['checks'])


class ModelTests(TestCase):
    """Test monitoring models"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='admin', password='adminpass', email='admin@test.com',
            is_staff=True, is_superuser=True,
        )

    def test_create_audit_log(self):
        log = AuditLog.objects.create(
            actor=self.user,
            action_type=AuditLog.ActionType.JOB_RETRY,
            target_type='job',
            target_id=str(uuid.uuid4()),
            description='Retried failed job',
        )
        self.assertIsNotNone(log.id)
        self.assertEqual(log.action_type, AuditLog.ActionType.JOB_RETRY)

    def test_create_alert_record(self):
        alert = AlertRecord.objects.create(
            alert_type=AlertRecord.AlertType.HIGH_MEMORY,
            severity=AlertRecord.Severity.WARNING,
            message='Memory usage at 85%',
        )
        self.assertIsNotNone(alert.id)
        self.assertFalse(alert.resolved)

    def test_resolve_alert(self):
        alert = AlertRecord.objects.create(
            alert_type=AlertRecord.AlertType.REDIS_UNAVAILABLE,
            severity=AlertRecord.Severity.CRITICAL,
            message='Redis is down',
        )
        alert.resolve(user=self.user)
        alert.refresh_from_db()
        self.assertTrue(alert.resolved)
        self.assertEqual(alert.resolved_by, self.user)

    def test_create_system_event(self):
        event = SystemEvent.objects.create(
            event_type=SystemEvent.EventType.WORKER_OFFLINE,
            message='All workers offline',
            severity='CRITICAL',
        )
        self.assertIsNotNone(event.id)

    def test_audit_log_str(self):
        log = AuditLog.objects.create(
            actor=self.user,
            action_type=AuditLog.ActionType.JOB_CANCEL,
            description='Cancelled stuck job',
        )
        self.assertIn('JOB_CANCEL', str(log))


class HealthEndpointTests(TestCase):
    """Test health API endpoints"""

    def setUp(self):
        self.client = APIClient()

    def test_health_check(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('status', response.data)
        self.assertIn('database', response.data.get('checks', {}))

    def test_health_live(self):
        response = self.client.get('/api/health/live/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], HealthStatus.HEALTHY)

    def test_health_ready(self):
        response = self.client.get('/api/health/ready/')
        self.assertIn(response.status_code, [200, 503])
        self.assertIn('status', response.data)

    def test_health_deep(self):
        response = self.client.get('/api/health/deep/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('checks', response.data)


class MetricsEndpointTests(TestCase):
    """Test metrics API endpoints"""

    def setUp(self):
        self.client = APIClient()

    def test_metrics_prometheus(self):
        response = self.client.get('/api/metrics/')
        self.assertEqual(response.status_code, 200)
        content = response.content.decode()
        self.assertIn('pdfworld_uptime_seconds', content)

    def test_metrics_json(self):
        response = self.client.get('/api/metrics/json/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('uptime_seconds', response.data)
        self.assertIn('counters', response.data)


class AdminEndpointTests(TestCase):
    """Test admin monitoring endpoints"""

    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='admin', password='adminpass', email='admin@test.com',
            is_staff=True, is_superuser=True,
        )
        self.regular_user = User.objects.create_user(
            username='user', password='userpass', email='user@test.com',
        )

    def test_admin_health_unauthenticated(self):
        response = self.client.get('/api/admin/health/')
        self.assertIn(response.status_code, [401, 403])

    def test_admin_health_non_admin(self):
        self.client.force_authenticate(user=self.regular_user)
        response = self.client.get('/api/admin/health/')
        self.assertEqual(response.status_code, 403)

    def test_admin_health(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/health/')
        self.assertEqual(response.status_code, 200)

    def test_admin_metrics(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/metrics/')
        self.assertEqual(response.status_code, 200)

    def test_admin_jobs(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/jobs/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('total', response.data)
        self.assertIn('by_status', response.data)

    def test_admin_workers(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/workers/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('worker_count', response.data)

    def test_admin_queues(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/queues/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('queues', response.data)

    def test_admin_audit_log(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/audit-log/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('results', response.data)

    def test_admin_alerts(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/admin/alerts/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('results', response.data)

    def test_admin_create_alert(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.post('/api/admin/alerts/create/', {
            'alert_type': 'HIGH_MEMORY',
            'severity': 'WARNING',
            'message': 'Test alert',
        }, format='json')
        self.assertEqual(response.status_code, 201)

    def test_admin_resolve_alert(self):
        self.client.force_authenticate(user=self.admin)
        alert = AlertRecord.objects.create(
            alert_type=AlertRecord.AlertType.HIGH_MEMORY,
            severity=AlertRecord.Severity.WARNING,
            message='Test',
        )
        response = self.client.post(f'/api/admin/alerts/{alert.id}/resolve/')
        self.assertEqual(response.status_code, 200)

    def test_admin_job_detail_not_found(self):
        self.client.force_authenticate(user=self.admin)
        fake_id = str(uuid.uuid4())
        response = self.client.get(f'/api/admin/jobs/{fake_id}/')
        self.assertEqual(response.status_code, 404)


class AuditLogTests(TestCase):
    """Test audit logging"""

    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin', password='adminpass', email='admin@test.com',
            is_staff=True, is_superuser=True,
        )

    def test_audit_log_created_on_action(self):
        log = AuditLog.objects.create(
            actor=self.admin,
            action_type=AuditLog.ActionType.JOB_RETRY,
            target_type='job',
            target_id=str(uuid.uuid4()),
            description='Retried job',
            request_id='test-request-id',
            ip_address='127.0.0.1',
            result='success',
        )
        self.assertEqual(log.request_id, 'test-request-id')
        self.assertEqual(log.ip_address, '127.0.0.1')

    def test_audit_log_filtering(self):
        for action_type in [AuditLog.ActionType.JOB_RETRY, AuditLog.ActionType.JOB_CANCEL]:
            AuditLog.objects.create(
                actor=self.admin,
                action_type=action_type,
                description='Test',
            )

        retries = AuditLog.objects.filter(action_type=AuditLog.ActionType.JOB_RETRY)
        self.assertEqual(retries.count(), 1)


class AlertTests(TestCase):
    """Test alert system"""

    def test_alert_severity_levels(self):
        for severity in ['INFO', 'WARNING', 'CRITICAL']:
            AlertRecord.objects.create(
                alert_type=AlertRecord.AlertType.HIGH_MEMORY,
                severity=severity,
                message=f'Test {severity}',
            )
        self.assertEqual(AlertRecord.objects.count(), 3)

    def test_alert_resolution(self):
        alert = AlertRecord.objects.create(
            alert_type=AlertRecord.AlertType.REDIS_UNAVAILABLE,
            severity=AlertRecord.Severity.CRITICAL,
            message='Redis down',
        )
        self.assertFalse(alert.resolved)
        alert.resolve()
        alert.refresh_from_db()
        self.assertTrue(alert.resolved)
        self.assertIsNotNone(alert.resolved_at)


class StructuredLoggingTests(TestCase):
    """Test structured logging configuration"""

    def test_structured_formatter(self):
        from apps.monitoring.logging_config import StructuredFormatter
        formatter = StructuredFormatter()
        record = logging.LogRecord(
            name='test', level=logging.INFO, pathname='test.py',
            lineno=1, msg='Test message', args=(), exc_info=None,
        )
        output = formatter.format(record)
        parsed = json.loads(output)
        self.assertEqual(parsed['level'], 'INFO')
        self.assertEqual(parsed['message'], 'Test message')
        self.assertEqual(parsed['service'], 'pdfworld-api')

    def test_sensitive_field_redaction(self):
        from apps.monitoring.logging_config import StructuredFormatter
        formatter = StructuredFormatter()
        sanitized = formatter._sanitize({'password': 'secret123', 'token': 'abc', 'normal': 'value'})
        self.assertEqual(sanitized['password'], '***REDACTED***')
        self.assertEqual(sanitized['token'], '***REDACTED***')
        self.assertEqual(sanitized['normal'], 'value')


class ConcurrencyTests(TestCase):
    """Test metrics thread safety"""

    def test_concurrent_increments(self):
        import threading
        collector = MetricsCollector()
        collector._counters.clear()

        def increment():
            for _ in range(100):
                collector.increment('concurrent_test')

        threads = [threading.Thread(target=increment) for _ in range(10)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(collector.get_counter('concurrent_test'), 1000)
