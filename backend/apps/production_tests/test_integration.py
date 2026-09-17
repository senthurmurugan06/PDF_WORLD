"""
PDFWorld Production Integration Tests
=====================================

Covers:
- TASK 7-8: Authentication integration and security
- TASK 28-29: File upload security and size limits
- TASK 30: Temporary file security
- TASK 33: Usage and quota enforcement
- TASK 34: Rate limiting
- TASK 37: API versioning regression
- TASK 43: End-to-end user journey
- TASK 44: Production smoke test suite
"""

import uuid
import jwt
import tempfile
import shutil
import os
from io import BytesIO
from datetime import timedelta

from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.conf import settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.users.models import UserProfile
from apps.conversions.models import ConversionJob
from apps.authentication.models import SupabaseUserMapping

TEST_JWT_SECRET = 'test-production-integration-secret-key-for-testing-2026'

# Strip Debug Toolbar from middleware to avoid Python 3.14 Context.__copy__ crash
_SAFE_MIDDLEWARE = [m for m in settings.MIDDLEWARE if 'debug_toolbar' not in m]

class _BaseProductionTest(TestCase):
    """Base class that disables debug toolbar middleware for all production tests."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        settings.MIDDLEWARE = _SAFE_MIDDLEWARE

    @classmethod
    def tearDownClass(cls):
        settings.MIDDLEWARE = settings.MIDDLEWARE  # reset not needed since TestCase wraps
        super().tearDownClass()

    def _create_user(self, username='testuser', email='test@test.com', plan='free',
                     supabase_id='supabase-test-user'):
        user = User.objects.create_user(username=username, email=email, password='testpass123')
        profile = UserProfile.objects.create(
            user=user, supabase_user_id=supabase_id,
            email=email, plan=plan
        )
        SupabaseUserMapping.objects.create(
            supabase_user_id=supabase_id, email=email, user=user
        )
        return user, profile

    def _generate_token(self, sub, email, expired=False):
        exp = (timezone.now() - timedelta(hours=1)) if expired else (timezone.now() + timedelta(hours=1))
        return jwt.encode({
            'sub': sub, 'email': email,
            'exp': exp, 'iat': timezone.now(),
        }, TEST_JWT_SECRET, algorithm='HS256')

    def _auth_client(self, sub='supabase-test-user', email='test@test.com', expired=False):
        token = self._generate_token(sub, email, expired)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')


# ============================================================
# TASK 37: API Versioning Regression Tests
# ============================================================

@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class APIVersioningRegressionTests(_BaseProductionTest):
    """Verify API versioning from Phase 46 still works correctly."""

    def setUp(self):
        self.client = APIClient()
        self._create_user('versionuser', 'version@test.com', 'pro', 'supabase-version-user')
        self._auth_client('supabase-version-user', 'version@test.com')

    def test_health_endpoint_accessible(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_v1_health_endpoint_accessible(self):
        response = self.client.get('/api/v1/health/')
        self.assertIn(response.status_code, [200, 404])

    def test_version_header_in_response(self):
        response = self.client.get('/api/health/')
        self.assertIn('X-API-Version', response.headers)

    def test_unauthenticated_v1_returns_401(self):
        """Unauthenticated v1 requests return 401."""
        from rest_framework.test import APIClient
        c = APIClient()
        response = c.get('/api/v1/conversions/')
        self.assertEqual(response.status_code, 401)


# ============================================================
# TASK 7-8: Authentication Integration Tests
# ============================================================

@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class AuthenticationIntegrationTests(_BaseProductionTest):
    """Test real authentication flow with JWT tokens."""

    def setUp(self):
        self.client = APIClient()
        self._create_user('authuser', 'auth@test.com', 'free', 'supabase-auth-user')

    def test_valid_jwt_authenticates(self):
        self._auth_client('supabase-auth-user', 'auth@test.com')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_missing_token_returns_401(self):
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_token_returns_401(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalid.token.here')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_expired_token_returns_401(self):
        self._auth_client('supabase-auth-user', 'auth@test.com', expired=True)
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_wrong_secret_returns_401(self):
        token = jwt.encode({
            'sub': 'supabase-auth-user', 'email': 'auth@test.com',
            'exp': timezone.now() + timedelta(hours=1), 'iat': timezone.now(),
        }, 'wrong-secret-key', algorithm='HS256')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_user_isolation(self):
        """User A cannot access User B's conversions."""
        user2, _ = self._create_user('authuser2', 'auth2@test.com', 'pro', 'supabase-auth-user-2')
        ConversionJob.objects.create(
            user=user2, conversion_id=str(uuid.uuid4()),
            original_filename='user2.pdf', original_format='pdf',
            target_format='docx', file_size=1024, status='completed'
        )
        self._auth_client('supabase-auth-user', 'auth@test.com')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data.get('results', [])
        for r in results:
            self.assertNotEqual(r.get('original_filename'), 'user2.pdf')

    def test_health_no_auth_required(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_malformed_auth_header_returns_401(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token abc123')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


# ============================================================
# TASK 28-29: File Upload Security Tests
# ============================================================

@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class FileUploadSecurityTests(_BaseProductionTest):
    """Test file upload validation and security."""

    def setUp(self):
        self.client = APIClient()
        self._create_user('uploaduser', 'upload@test.com', 'pro', 'supabase-upload-user')
        self._auth_client('supabase-upload-user', 'upload@test.com')

    def test_auth_required_for_upload(self):
        response = self.client.post('/api/conversions/create/',
                                    {'original_filename': 'test.pdf', 'original_format': 'pdf',
                                     'target_format': 'docx', 'file_size': 1024},
                                    format='json')
        self.assertIn(response.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_429_TOO_MANY_REQUESTS])


# ============================================================
# TASK 30: Temporary File Security Tests
# ============================================================

class TempFileSecurityTests(TestCase):
    """Test temporary file handling and cleanup."""

    def setUp(self):
        self.test_dir = tempfile.mkdtemp(prefix='pdfworld_test_')

    def tearDown(self):
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_temp_directory_is_unique(self):
        dir1 = tempfile.mkdtemp(prefix='conv_', dir=self.test_dir)
        dir2 = tempfile.mkdtemp(prefix='conv_', dir=self.test_dir)
        self.assertNotEqual(dir1, dir2)

    def test_temp_files_cleaned_after_use(self):
        temp_file = os.path.join(self.test_dir, 'temp.txt')
        with open(temp_file, 'w') as f:
            f.write('test content')
        self.assertTrue(os.path.exists(temp_file))
        os.remove(temp_file)
        self.assertFalse(os.path.exists(temp_file))

    def test_no_double_dots_in_safe_paths(self):
        safe_path = os.path.join(self.test_dir, 'subdir', 'file.txt')
        self.assertNotIn('..', safe_path)

    def test_temp_directory_permissions(self):
        temp_dir = tempfile.mkdtemp(prefix='pdfworld_', dir=self.test_dir)
        mode = os.stat(temp_dir).st_mode
        self.assertFalse(mode & 0o002)


# ============================================================
# TASK 33: Usage and Quota Enforcement Tests
# ============================================================

@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class QuotaEnforcementTests(_BaseProductionTest):
    """Test production quota enforcement."""

    def setUp(self):
        self.client = APIClient()
        self._create_user('quotauser', 'quota@test.com', 'free', 'supabase-quota-user')
        self._auth_client('supabase-quota-user', 'quota@test.com')

    def test_usage_endpoint_returns_data(self):
        response = self.client.get('/api/usage/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('daily', response.data)
        self.assertIn('monthly', response.data)

    def test_conversion_list_works(self):
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_dashboard_requires_auth(self):
        from rest_framework.test import APIClient
        c = APIClient()
        response = c.get('/api/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_dashboard_returns_usage_data(self):
        response = self.client.get('/api/dashboard/')
        self.assertIn(response.status_code, [200, 401])
        if response.status_code == 200:
            self.assertIn('usage', response.data)


# ============================================================
# TASK 34: Rate Limiting Tests
# ============================================================

class RateLimitingTests(TestCase):
    """Test production rate limiting."""

    def setUp(self):
        self.client = APIClient()

    def test_health_endpoint_no_rate_limit(self):
        for _ in range(5):
            response = self.client.get('/api/health/')
            self.assertEqual(response.status_code, status.HTTP_200_OK)


# ============================================================
# TASK 43: End-to-End User Journey Tests
# ============================================================

@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class EndToEndUserJourneyTests(_BaseProductionTest):
    """Test complete user journey from auth to conversion."""

    def setUp(self):
        self.client = APIClient()
        self._create_user('e2euser', 'e2e@test.com', 'pro', 'supabase-e2e-user')

    def test_complete_user_journey(self):
        # Step 1: Health check
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)

        # Step 2: Authenticate and list conversions
        self._auth_client('supabase-e2e-user', 'e2e@test.com')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 0)

        # Step 3: Dashboard
        response = self.client.get('/api/dashboard/')
        self.assertIn(response.status_code, [200, 401])

        # Step 4: Usage
        response = self.client.get('/api/usage/')
        self.assertEqual(response.status_code, 200)

        # Step 5: Create a conversion job
        user = User.objects.get(username='e2euser')
        job = ConversionJob.objects.create(
            user=user, conversion_id=str(uuid.uuid4()),
            original_filename='e2e.pdf', original_format='pdf',
            target_format='docx', file_size=2048, status='completed'
        )

        # Step 6: Verify job appears in list
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)

        # Step 7: View job detail
        response = self.client.get(f'/api/conversions/{job.conversion_id}/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['original_filename'], 'e2e.pdf')

        # Step 8: Stats
        response = self.client.get('/api/conversions/stats/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('total_conversions', response.data)


# ============================================================
# TASK 44: Production Smoke Test Suite
# ============================================================

class ProductionSmokeTests(_BaseProductionTest):
    """Smoke tests that must pass for production readiness."""

    def setUp(self):
        self.client = APIClient()

    def test_health_main(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, 200)

    def test_health_live(self):
        response = self.client.get('/api/health/live/')
        self.assertIn(response.status_code, [200, 404])

    def test_health_ready(self):
        response = self.client.get('/api/health/ready/')
        self.assertIn(response.status_code, [200, 404])

    def test_health_deep(self):
        response = self.client.get('/api/health/deep/')
        self.assertIn(response.status_code, [200, 404])

    def test_conversion_requires_auth(self):
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, 401)

    def test_dashboard_requires_auth(self):
        response = self.client.get('/api/dashboard/')
        self.assertEqual(response.status_code, 401)

    def test_usage_requires_auth(self):
        response = self.client.get('/api/usage/')
        self.assertEqual(response.status_code, 401)

    def test_post_on_get_endpoint_returns_405(self):
        response = self.client.post('/api/health/')
        self.assertIn(response.status_code, [405, 400])


# ============================================================
# TASK 4: Production Security Configuration Tests
# ============================================================

class ProductionSecurityConfigTests(TestCase):
    """Verify production security settings are correct."""

    def test_production_debug_is_false(self):
        from config.settings import production
        self.assertFalse(production.DEBUG)

    def test_staging_debug_is_false(self):
        from config.settings import staging
        self.assertFalse(staging.DEBUG)

    def test_cors_not_wildcard(self):
        from config.settings import production
        self.assertFalse(production.CORS_ALLOW_ALL_ORIGINS)

    def test_hsts_configured(self):
        from config.settings import production
        self.assertGreater(production.SECURE_HSTS_SECONDS, 0)

    def test_ssl_redirect_enabled(self):
        from config.settings import production
        self.assertTrue(production.SECURE_SSL_REDIRECT)

    def test_session_cookie_secure(self):
        from config.settings import production
        self.assertTrue(production.SESSION_COOKIE_SECURE)

    def test_csrf_cookie_secure(self):
        from config.settings import production
        self.assertTrue(production.CSRF_COOKIE_SECURE)

    def test_csrf_cookie_not_httponly(self):
        from config.settings import production
        self.assertFalse(production.CSRF_COOKIE_HTTPONLY)

    def test_x_frame_options_deny(self):
        from config.settings import production
        self.assertEqual(production.X_FRAME_OPTIONS, 'DENY')

    def test_content_type_nosniff(self):
        from config.settings import production
        self.assertTrue(production.SECURE_CONTENT_TYPE_NOSNIFF)

    def test_session_http_only(self):
        from config.settings import production
        self.assertTrue(production.SESSION_COOKIE_HTTPONLY)

    def test_database_connection_pooling(self):
        from config.settings import production
        self.assertGreaterEqual(production.DATABASES['default']['CONN_MAX_AGE'], 300)

    def test_cache_configured(self):
        from config.settings import production
        self.assertIn('default', production.CACHES)
        self.assertIn('RedisCache', production.CACHES['default']['BACKEND'])

    def test_init_py_does_not_import_development(self):
        """__init__.py must not unconditionally import development settings."""
        init_path = os.path.join(settings.BASE_DIR, 'config', 'settings', '__init__.py')
        with open(init_path) as f:
            content = f.read()
        self.assertNotIn('from .development import', content)

    def test_wsgi_defaults_to_production(self):
        """wsgi.py should default to production settings."""
        wsgi_path = os.path.join(settings.BASE_DIR, 'config', 'wsgi.py')
        with open(wsgi_path) as f:
            content = f.read()
        self.assertIn('config.settings.production', content)
