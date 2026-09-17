"""
PDFWorld Security Tests - Authentication & Authorization
"""

import uuid
import jwt
from datetime import timedelta
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.users.models import UserProfile
from apps.conversions.models import ConversionJob
from apps.authentication.models import SupabaseUserMapping


TEST_JWT_SECRET = 'test-secret-for-security-tests'

TEST_MIDDLEWARE = [
    m for m in getattr(__import__('django.conf', fromlist=['settings']), 'settings').MIDDLEWARE
    if 'debug_toolbar' not in m
]


@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET, MIDDLEWARE=TEST_MIDDLEWARE)
class SecurityTests(TestCase):
    """Test authentication and authorization security"""

    def setUp(self):
        self.client = APIClient()
        self.user1 = User.objects.create_user(
            username='user1', email='user1@example.com', password='testpass123'
        )
        self.user2 = User.objects.create_user(
            username='user2', email='user2@example.com', password='testpass123'
        )
        self.profile1 = UserProfile.objects.create(
            user=self.user1, supabase_user_id='supabase-user-1',
            email='user1@example.com', plan='free'
        )
        self.profile2 = UserProfile.objects.create(
            user=self.user2, supabase_user_id='supabase-user-2',
            email='user2@example.com', plan='pro'
        )
        SupabaseUserMapping.objects.create(
            supabase_user_id='supabase-user-1', email='user1@example.com', user=self.user1
        )
        SupabaseUserMapping.objects.create(
            supabase_user_id='supabase-user-2', email='user2@example.com', user=self.user2
        )
        self.job1 = ConversionJob.objects.create(
            user=self.user1, conversion_id=str(uuid.uuid4()),
            original_filename='test1.pdf', original_format='pdf',
            target_format='pdf', file_size=1024, status='completed'
        )
        self.job2 = ConversionJob.objects.create(
            user=self.user2, conversion_id=str(uuid.uuid4()),
            original_filename='test2.pdf', original_format='pdf',
            target_format='pdf', file_size=2048, status='completed'
        )

    def _generate_jwt(self, supabase_user_id, email, expired=False):
        payload = {
            'sub': str(supabase_user_id),
            'email': email,
            'exp': timezone.now() + timedelta(hours=1) if not expired else timezone.now() - timedelta(hours=1),
            'iat': timezone.now(),
        }
        return jwt.encode(payload, TEST_JWT_SECRET, algorithm='HS256')

    def test_missing_jwt_returns_401(self):
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_jwt_returns_401(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer invalid-token')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_expired_jwt_returns_401(self):
        token = self._generate_jwt('supabase-user-1', 'user1@example.com', expired=True)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_valid_jwt_returns_200(self):
        token = self._generate_jwt('supabase-user-1', 'user1@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_user_a_cannot_access_user_b_conversions(self):
        token = self._generate_jwt('supabase-user-1', 'user1@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        results = response.data.get('results', [])
        conversion_ids = [r['conversion_id'] for r in results]
        self.assertNotIn(self.job2.conversion_id, conversion_ids)
        self.assertIn(self.job1.conversion_id, conversion_ids)

    def test_user_a_cannot_access_user_b_conversion_detail(self):
        token = self._generate_jwt('supabase-user-1', 'user1@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.get(f'/api/conversions/{self.job2.conversion_id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_user_a_cannot_delete_user_b_conversion(self):
        token = self._generate_jwt('supabase-user-1', 'user1@example.com')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        response = self.client.delete(f'/api/conversions/{self.job2.conversion_id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(ConversionJob.objects.filter(id=self.job2.id).exists())

    def test_unauthenticated_dashboard_returns_401(self):
        response = self.client.get('/api/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unauthenticated_usage_returns_401(self):
        response = self.client.get('/api/usage/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_health_check_no_auth_required(self):
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
