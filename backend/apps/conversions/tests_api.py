"""
PDFWorld Conversion API Tests
"""

import uuid
import jwt
from datetime import timedelta
from unittest.mock import patch
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.users.models import UserProfile
from apps.conversions.models import ConversionJob
from apps.authentication.models import SupabaseUserMapping

TEST_JWT_SECRET = 'test-secret-for-conversion-api-tests'


@override_settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
class ConversionAPITests(TestCase):
    """Test conversion API endpoints"""
    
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
        
        self.jobs = []
        for i in range(5):
            job = ConversionJob.objects.create(
                user=self.user, conversion_id=str(uuid.uuid4()),
                original_filename=f'test{i}.pdf', original_format='pdf',
                target_format='pdf', file_size=1024 * (i + 1),
                status='completed' if i < 3 else 'failed',
                quality_score=0.95 if i < 3 else None,
                page_count=10 if i < 3 else None,
                engine='libreoffice'
            )
            self.jobs.append(job)
        
        token = jwt.encode({
            'sub': 'supabase-test-user',
            'email': 'test@example.com',
            'exp': timezone.now() + timedelta(hours=1),
            'iat': timezone.now(),
        }, TEST_JWT_SECRET, algorithm='HS256')
        self.auth_header = f'Bearer {token}'

    def test_conversion_list_requires_auth(self):
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_conversion_list_returns_user_jobs(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 5)

    def test_conversion_list_filter_by_status(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/?status=completed')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 3)

    def test_conversion_list_filter_by_format(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/?original_format=pdf')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 5)

    def test_conversion_list_search(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/?search=test0')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 1)

    def test_conversion_list_pagination(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/?page=1&page_size=2')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 5)
        self.assertEqual(len(response.data['results']), 2)

    def test_conversion_detail(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        job = self.jobs[0]
        response = self.client.get(f'/api/conversions/{job.conversion_id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['original_filename'], 'test0.pdf')

    def test_conversion_detail_not_found(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/nonexistent/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_conversion_delete(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        job = self.jobs[0]
        response = self.client.delete(f'/api/conversions/{job.conversion_id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(ConversionJob.objects.filter(id=job.id).exists())

    @patch('apps.usage.decorators.quota_service')
    @patch('apps.conversions.views.ConversionRateThrottle.allow_request', return_value=True)
    def test_conversion_create(self, mock_throttle, mock_quota):
        mock_quota.check_daily_quota.return_value = (True, None, None)
        mock_quota.check_monthly_quota.return_value = (True, None, None)
        mock_quota.check_concurrent.return_value = (True, None, None)
        mock_quota.reserve_quota.return_value = (True, None, None)

        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        data = {
            'original_filename': 'newfile.docx',
            'original_format': 'docx',
            'target_format': 'pdf',
            'file_size': 2048,
        }
        response = self.client.post('/api/conversions/create/', data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['original_filename'], 'newfile.docx')

    def test_conversion_stats(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        response = self.client.get('/api/conversions/stats/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('total_conversions', response.data)
        self.assertIn('successful_conversions', response.data)

    def test_conversion_bulk_delete(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        ids = [self.jobs[0].conversion_id, self.jobs[1].conversion_id]
        response = self.client.post(
            '/api/conversions/bulk-delete/',
            {'ids': ids},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['deleted'], 2)
