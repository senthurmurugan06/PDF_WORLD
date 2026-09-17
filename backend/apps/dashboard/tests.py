"""
PDFWorld Dashboard API Tests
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

TEST_JWT_SECRET = 'test-secret-for-dashboard-tests'


@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class DashboardAPITests(TestCase):
    """Test dashboard API endpoint"""
    
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='testpass123'
        )
        self.profile = UserProfile.objects.create(
            user=self.user, supabase_user_id='supabase-test-user',
            email='test@example.com', plan='pro'
        )
        SupabaseUserMapping.objects.create(
            supabase_user_id='supabase-test-user',
            email='test@example.com',
            user=self.user,
        )
        
        for i in range(3):
            ConversionJob.objects.create(
                user=self.user, conversion_id=str(uuid.uuid4()),
                original_filename=f'test{i}.docx', original_format='docx',
                target_format='pdf', file_size=1024 * (i + 1),
                status='completed', quality_score=0.95,
                page_count=10, engine='libreoffice'
            )
        
        token = jwt.encode({
            'sub': 'supabase-test-user',
            'email': 'test@example.com',
            'exp': timezone.now() + timedelta(hours=1),
            'iat': timezone.now(),
        }, TEST_JWT_SECRET, algorithm='HS256')
        self.auth_header = f'Bearer {token}'

    def test_dashboard_requires_auth(self):
        response = self.client.get('/api/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_dashboard_returns_user_data(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        self.assertIn('user', response.data)
        self.assertIn('conversions', response.data)
        self.assertIn('usage', response.data)
        self.assertIn('recent_conversions', response.data)
        self.assertIn('time_saved', response.data)

    def test_dashboard_conversion_stats(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/dashboard/')
        
        conversions = response.data['conversions']
        self.assertEqual(conversions['total'], 3)
        self.assertEqual(conversions['successful'], 3)
        self.assertEqual(conversions['failed'], 0)

    def test_dashboard_user_info(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/dashboard/')
        
        user_data = response.data['user']
        self.assertEqual(user_data['email'], 'test@example.com')
        self.assertEqual(user_data['plan'], 'pro')

    def test_dashboard_usage_limits(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/dashboard/')
        
        limits = response.data['usage']['limits']
        self.assertIn('max_daily_conversions', limits)
        self.assertIn('max_file_size_bytes', limits)
        self.assertIn('remaining_today', limits)
