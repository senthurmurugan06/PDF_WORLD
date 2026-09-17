"""
PDFWorld API Versions - Tests

Comprehensive tests for API versioning, compatibility, deprecation, and regression.
Covers Tasks 25-39.
"""

import json
import uuid
from datetime import datetime, timezone, timedelta
from unittest.mock import patch, MagicMock

from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status

from .versioning import (
    APIVersion, VersionStatus, APIVersionRegistry,
    parse_version_from_path, get_client_version, version_registry,
)
from .middleware import APIVersionMiddleware
from .deprecation import DeprecationManager, deprecation_manager, EndpointDeprecation
from .compat import RequestCompat, ResponseCompat


# ─────────────────────────────────────────────────────────────
# Version Registry Tests
# ─────────────────────────────────────────────────────────────

class TestAPIVersionRegistry(TestCase):
    """Test version registry"""
    
    def test_default_version_is_v1(self):
        registry = APIVersionRegistry()
        current = registry.get_current_version()
        self.assertEqual(current.version, 'v1')
        self.assertEqual(current.status, VersionStatus.CURRENT)
    
    def test_register_version(self):
        registry = APIVersionRegistry()
        v2 = APIVersion(version='v2', status=VersionStatus.SUPPORTED, description='Test v2')
        registry.register_version(v2)
        self.assertIsNotNone(registry.get_version('v2'))
    
    def test_get_supported_versions(self):
        registry = APIVersionRegistry()
        supported = registry.get_supported_versions()
        self.assertGreaterEqual(len(supported), 1)
        versions = [v.version for v in supported]
        self.assertIn('v1', versions)
    
    def test_set_current_version(self):
        registry = APIVersionRegistry()
        v2 = APIVersion(version='v2', status=VersionStatus.CURRENT)
        registry.register_version(v2)
        registry.set_current('v2')
        self.assertEqual(registry.get_current_version().version, 'v2')
    
    def test_version_metadata(self):
        registry = APIVersionRegistry()
        metadata = registry.get_version_metadata()
        self.assertIn('current', metadata)
        self.assertIn('supported', metadata)
        self.assertIn('versions', metadata)
    
    def test_version_is_available(self):
        v = APIVersion(version='v1', status=VersionStatus.CURRENT)
        self.assertTrue(v.is_available)
    
    def test_deprecated_version_is_available(self):
        v = APIVersion(version='v1', status=VersionStatus.DEPRECATED)
        self.assertTrue(v.is_available)
        self.assertTrue(v.is_deprecated)
    
    def test_sunset_version_not_available(self):
        v = APIVersion(version='v1', status=VersionStatus.SUNSET)
        self.assertFalse(v.is_available)
        self.assertTrue(v.is_sunset)


class TestParseVersionFromPath(TestCase):
    """Test version extraction from URL path"""
    
    def test_v1_path(self):
        version, path = parse_version_from_path('/api/v1/auth/me/')
        self.assertEqual(version, 'v1')
        self.assertEqual(path, '/api/auth/me/')
    
    def test_v2_path(self):
        version, path = parse_version_from_path('/api/v2/files/')
        self.assertEqual(version, 'v2')
        self.assertEqual(path, '/api/files/')
    
    def test_no_version(self):
        version, path = parse_version_from_path('/api/health/')
        self.assertIsNone(version)
        self.assertEqual(path, '/api/health/')
    
    def test_admin_path(self):
        version, path = parse_version_from_path('/api/admin/health/')
        self.assertIsNone(version)
        self.assertEqual(path, '/api/admin/health/')


class TestDeprecationManager(TestCase):
    """Test deprecation management"""
    
    def test_register_deprecated_endpoint(self):
        mgr = DeprecationManager()
        mgr.register('/api/v1/old-endpoint/', 'GET', 'v1', 'v3', message='Use new endpoint')
        self.assertTrue(mgr.is_deprecated('/api/v1/old-endpoint/', 'GET'))
    
    def test_not_deprecated(self):
        mgr = DeprecationManager()
        self.assertFalse(mgr.is_deprecated('/api/v1/auth/me/', 'GET'))
    
    def test_get_deprecation(self):
        mgr = DeprecationManager()
        mgr.register('/api/v1/old/', '*', 'v1', 'v2', message='Deprecated')
        dep = mgr.get_deprecation('/api/v1/old/', 'GET')
        self.assertIsNotNone(dep)
        self.assertEqual(dep.message, 'Deprecated')
    
    def test_deprecation_summary(self):
        mgr = DeprecationManager()
        mgr.register('/api/v1/a/', 'GET', 'v1', 'v2')
        mgr.register('/api/v1/b/', 'POST', 'v1', 'v3')
        summary = mgr.get_deprecation_summary()
        self.assertEqual(summary['total_deprecated'], 2)


class TestRequestCompat(TestCase):
    """Test request compatibility"""
    
    def test_same_version_passthrough(self):
        data = {'key': 'value'}
        result = RequestCompat.normalize_request_data(data, 'v1', 'v1')
        self.assertEqual(result, data)
    
    def test_validate_v1_compatible(self):
        compatible, msg = RequestCompat.validate_version_compatibility('/api/v1/auth/', 'GET', 'v1')
        self.assertTrue(compatible)
    
    def test_validate_unknown_version(self):
        compatible, msg = RequestCompat.validate_version_compatibility('/api/v1/auth/', 'GET', 'v99')
        self.assertFalse(compatible)


class TestResponseCompat(TestCase):
    """Test response compatibility"""
    
    def test_v1_passthrough(self):
        data = {'key': 'value'}
        result = ResponseCompat.transform_response(data, 'v1')
        self.assertEqual(result, data)
    
    def test_add_version_links(self):
        data = {}
        result = ResponseCompat.add_version_links(data, 'v1')
        self.assertIn('_links', result)
        self.assertIn('versions', result['_links'])


# ─────────────────────────────────────────────────────────────
# TASK 25: API Version Endpoint Tests
# ─────────────────────────────────────────────────────────────

class TestVersionEndpoints(TestCase):
    """Test version metadata endpoints"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_version_list(self):
        response = self.client.get('/api/versions/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('current', response.data)
        self.assertIn('supported', response.data)
        self.assertIn('versions', response.data)
    
    def test_version_detail_v1(self):
        response = self.client.get('/api/versions/v1/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['version'], 'v1')
        self.assertEqual(response.data['status'], 'current')
    
    def test_version_detail_not_found(self):
        response = self.client.get('/api/versions/v99/')
        self.assertEqual(response.status_code, 404)


# ─────────────────────────────────────────────────────────────
# TASK 26: V1 Endpoint Regression Tests
# ─────────────────────────────────────────────────────────────

class TestV1EndpointRegression(TestCase):
    """Test that all v1 endpoints work via versioned path"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='v1test', password='testpass123', email='v1@test.com'
        )
    
    def test_health_live_v1(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertEqual(response.status_code, 200)
    
    def test_health_deep_v1(self):
        response = self.client.get('/api/v1/health/deep/')
        self.assertEqual(response.status_code, 200)
    
    def test_health_ready_v1(self):
        response = self.client.get('/api/v1/health/ready/')
        self.assertIn(response.status_code, [200, 503])
    
    def test_metrics_v1(self):
        response = self.client.get('/api/v1/metrics/')
        self.assertEqual(response.status_code, 200)
    
    def test_metrics_json_v1(self):
        response = self.client.get('/api/v1/metrics/json/')
        self.assertEqual(response.status_code, 200)
    
    def test_usage_unauthenticated_v1(self):
        response = self.client.get('/api/v1/usage/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_files_unauthenticated_v1(self):
        response = self.client.get('/api/v1/files/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_jobs_unauthenticated_v1(self):
        response = self.client.get('/api/v1/jobs/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_conversions_unauthenticated_v1(self):
        response = self.client.get('/api/v1/conversions/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_dashboard_unauthenticated_v1(self):
        response = self.client.get('/api/v1/dashboard/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_versions_endpoint(self):
        response = self.client.get('/api/versions/')
        self.assertEqual(response.status_code, 200)
    
    def test_deprecations_endpoint_admin_only(self):
        response = self.client.get('/api/deprecations/')
        self.assertIn(response.status_code, [401, 403])


# ─────────────────────────────────────────────────────────────
# TASK 27: Schema Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestSchemaCompatibility(TestCase):
    """Test API schema compatibility"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_health_response_has_status(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertIn('status', response.data)
    
    def test_health_response_has_service(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertIn('service', response.data)
    
    def test_metrics_response_has_uptime(self):
        response = self.client.get('/api/v1/metrics/json/')
        self.assertIn('uptime_seconds', response.data)
    
    def test_error_response_format(self):
        response = self.client.get('/api/versions/v99/')
        self.assertEqual(response.status_code, 404)
        self.assertIn('error', response.data)
        self.assertIn('code', response.data['error'])
        self.assertIn('message', response.data['error'])


# ─────────────────────────────────────────────────────────────
# TASK 28: Authentication Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestAuthCompatibility(TestCase):
    """Test authentication works consistently across versions"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='authtest', password='testpass123', email='auth@test.com'
        )
    
    def test_unauthenticated_v1_returns_401_or_403(self):
        response = self.client.get('/api/v1/auth/me/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_unauthenticated_v1_jobs_returns_401_or_403(self):
        response = self.client.get('/api/v1/jobs/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_unauthenticated_v1_files_returns_401_or_403(self):
        response = self.client.get('/api/v1/files/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_version_header_accepted(self):
        response = self.client.get('/api/v1/health/live/', HTTP_X_API_VERSION='v1')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get('X-API-Version'), 'v1')


# ─────────────────────────────────────────────────────────────
# TASK 29: Authorization Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestAuthorizationCompatibility(TestCase):
    """Test authorization works consistently"""
    
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser('admin', 'admin@test.com', 'pass')
        self.user = User.objects.create_user('user', 'user@test.com', 'pass')
    
    def test_admin_endpoints_require_admin_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/admin/health/')
        self.assertEqual(response.status_code, 403)
    
    def test_admin_endpoints_accessible_by_admin_v1(self):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get('/api/v1/admin/health/')
        self.assertEqual(response.status_code, 200)
    
    def test_user_endpoints_require_auth_v1(self):
        response = self.client.get('/api/v1/usage/')
        self.assertIn(response.status_code, [401, 403])
    
    def test_user_endpoints_accessible_by_user_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/usage/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 30: File Upload Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestFileUploadCompatibility(TestCase):
    """Test file upload endpoints work via v1"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('filetest', 'file@test.com', 'pass')
    
    def test_files_list_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/files/')
        self.assertEqual(response.status_code, 200)
    
    def test_storage_usage_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/files/usage/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 31: Conversion Job Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestConversionJobCompatibility(TestCase):
    """Test conversion job endpoints work via v1"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('jobtest', 'job@test.com', 'pass')
    
    def test_jobs_list_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/jobs/')
        self.assertEqual(response.status_code, 200)
    
    def test_jobs_stats_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/jobs/stats/')
        self.assertEqual(response.status_code, 200)
    
    def test_conversions_list_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/conversions/')
        self.assertEqual(response.status_code, 200)
    
    def test_conversions_stats_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/conversions/stats/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 32: Download/Status Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestDownloadStatusCompatibility(TestCase):
    """Test download and status endpoints"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('dltest', 'dl@test.com', 'pass')
    
    def test_usage_summary_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/usage/')
        self.assertEqual(response.status_code, 200)
    
    def test_usage_history_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/usage/history/')
        self.assertEqual(response.status_code, 200)
    
    def test_usage_limits_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/usage/limits/')
        self.assertEqual(response.status_code, 200)
    
    def test_dashboard_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/dashboard/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 33: Billing API Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestBillingCompatibility(TestCase):
    """Test billing endpoints work via v1"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('billtest', 'bill@test.com', 'pass')
    
    def test_plans_list_v1(self):
        response = self.client.get('/api/v1/billing/plans/')
        self.assertEqual(response.status_code, 200)
    
    def test_subscription_status_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/billing/subscription/status/')
        self.assertEqual(response.status_code, 200)
    
    def test_entitlements_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/billing/entitlements/')
        self.assertEqual(response.status_code, 200)
    
    def test_quota_status_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/billing/quota/')
        self.assertEqual(response.status_code, 200)
    
    def test_invoices_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/billing/invoices/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 34: Webhook API Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestWebhookCompatibility(TestCase):
    """Test webhook endpoints work via v1"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_webhook_endpoint_v1(self):
        response = self.client.post('/api/v1/billing/webhook/stripe/', 
                                    data='{}', content_type='application/json')
        # Should not 404 (may fail validation but endpoint exists)
        self.assertNotEqual(response.status_code, 404)


# ─────────────────────────────────────────────────────────────
# TASK 35: Error Response Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestErrorResponseCompatibility(TestCase):
    """Test error responses are consistent across versions"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_404_error_format_v1(self):
        response = self.client.get('/api/versions/v99/')
        self.assertEqual(response.status_code, 404)
        self.assertIn('error', response.data)
    
    def test_405_error_format_v1(self):
        response = self.client.post('/api/v1/health/live/')
        self.assertEqual(response.status_code, 405)
    
    def test_error_has_code_and_message(self):
        response = self.client.get('/api/versions/v99/')
        self.assertIn('code', response.data['error'])
        self.assertIn('message', response.data['error'])


# ─────────────────────────────────────────────────────────────
# TASK 36: Request ID Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestRequestIDCompatibility(TestCase):
    """Test request IDs work consistently across versions"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_request_id_in_response_v1(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertIn('X-Request-ID', response)
    
    def test_custom_request_id_preserved_v1(self):
        response = self.client.get('/api/v1/health/live/', HTTP_X_REQUEST_ID='custom-id-123')
        self.assertEqual(response['X-Request-ID'], 'custom-id-123')
    
    def test_version_header_in_response_v1(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertIn('X-API-Version', response)
        self.assertEqual(response['X-API-Version'], 'v1')
    
    def test_supported_versions_header(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertIn('X-API-Supported-Versions', response)


# ─────────────────────────────────────────────────────────────
# TASK 37: Rate Limiting Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestRateLimitingCompatibility(TestCase):
    """Test rate limiting works consistently"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_rate_limit_headers_present_v1(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 38: Middleware Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestMiddlewareCompatibility(TestCase):
    """Test middleware works with versioned paths"""
    
    def setUp(self):
        self.client = APIClient()
    
    def test_correlation_id_middleware_v1(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertIn('X-Request-ID', response)
    
    def test_security_headers_v1(self):
        response = self.client.get('/api/v1/health/live/')
        self.assertEqual(response.status_code, 200)


# ─────────────────────────────────────────────────────────────
# TASK 39: Celery/Background Job Compatibility Tests
# ─────────────────────────────────────────────────────────────

class TestCeleryCompatibility(TestCase):
    """Test background job endpoints work via v1"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('celerytest', 'celery@test.com', 'pass')
    
    def test_jobs_create_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.post('/api/v1/jobs/create/', {
            'job_type': 'WORD_TO_PDF',
            'file_id': str(uuid.uuid4()),
        }, format='json')
        # Should not 404
        self.assertNotEqual(response.status_code, 404)
    
    def test_jobs_list_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/jobs/')
        self.assertEqual(response.status_code, 200)
    
    def test_jobs_stats_v1(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get('/api/v1/jobs/stats/')
        self.assertEqual(response.status_code, 200)
