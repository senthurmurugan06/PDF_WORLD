"""
PDFWorld Jobs App - Integration Tests

Tests for job lifecycle, Celery tasks, and API integration.
"""

import uuid
from unittest.mock import patch, MagicMock
from django.test import TestCase, TransactionTestCase
from django.contrib.auth.models import User
from django.utils import timezone

from .models import Job, JobAuditLog
from .service import JobService


class JobLifecycleTests(TestCase):
    """Test complete job lifecycle"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.service = JobService()

    def test_full_job_lifecycle(self):
        """Test: Create -> Process -> Complete"""
        # Create
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        self.assertEqual(job.status, Job.Status.QUEUED)

        # Start processing
        job.mark_processing()
        self.assertEqual(job.status, Job.Status.PROCESSING)
        self.assertIsNotNone(job.started_at)

        # Validate
        job.mark_validating()
        self.assertEqual(job.status, Job.Status.VALIDATING)
        self.assertEqual(job.progress, 75)

        # Complete
        job.mark_completed(
            output_filename='test.pdf',
            output_file_size=2048,
            quality_score=0.95,
            page_count=5,
            conversion_time_ms=1500,
            engine='libreoffice',
        )
        self.assertEqual(job.status, Job.Status.COMPLETED)
        self.assertEqual(job.progress, 100)
        self.assertTrue(job.is_terminal)

    def test_job_failure_lifecycle(self):
        """Test: Create -> Process -> Fail"""
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        job.mark_processing()
        job.mark_failed(
            error_code=Job.ErrorCode.CONVERSION_FAILED,
            error_message='LibreOffice not available',
        )
        self.assertEqual(job.status, Job.Status.FAILED)
        self.assertTrue(job.is_terminal)

    def test_job_cancellation_lifecycle(self):
        """Test: Create -> Process -> Cancel"""
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        job.mark_processing()
        success = self.service.cancel_job(str(job.id), self.user)
        self.assertTrue(success)
        job.refresh_from_db()
        self.assertEqual(job.status, Job.Status.CANCELLED)

    def test_cannot_cancel_completed_job(self):
        """Test that completed jobs cannot be cancelled"""
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        job.mark_processing()
        job.mark_completed(output_filename='test.pdf')
        
        success = self.service.cancel_job(str(job.id), self.user)
        self.assertFalse(success)


class JobAuditLogTests(TestCase):
    """Test audit logging"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.service = JobService()

    def test_audit_log_created_on_job_creation(self):
        """Audit log should be created when job is created"""
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        logs = JobAuditLog.objects.filter(job=job)
        self.assertEqual(logs.count(), 1)
        self.assertEqual(logs.first().to_status, Job.Status.QUEUED)


class JobServiceTests(TestCase):
    """Test JobService methods"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.service = JobService()

    def test_create_multiple_jobs(self):
        """Test creating multiple jobs"""
        jobs = []
        for i in range(5):
            job = self.service.create_job(
                user=self.user,
                job_type=Job.JobType.WORD_TO_PDF,
                file_id='550e8400-e29b-41d4-a716-446655440000',
                original_filename=f'test{i}.docx',
                input_format='docx',
                file_size=1024,
            )
            jobs.append(job)
        
        self.assertEqual(len(jobs), 5)
        self.assertEqual(Job.objects.filter(user=self.user).count(), 5)

    def test_get_user_jobs_with_filters(self):
        """Test filtering jobs by status"""
        # Create jobs with different statuses
        for i in range(3):
            job = self.service.create_job(
                user=self.user,
                job_type=Job.JobType.WORD_TO_PDF,
                file_id='550e8400-e29b-41d4-a716-446655440000',
                original_filename=f'test{i}.docx',
                input_format='docx',
                file_size=1024,
            )
            if i < 2:
                job.mark_processing()

        # Filter by processing status
        processing_jobs = self.service.get_user_jobs(self.user, status=Job.Status.PROCESSING)
        self.assertEqual(len(processing_jobs), 2)

        # Filter by queued status
        queued_jobs = self.service.get_user_jobs(self.user, status=Job.Status.QUEUED)
        self.assertEqual(len(queued_jobs), 1)

    def test_get_user_stats(self):
        """Test user statistics"""
        # Create and complete some jobs
        for i in range(3):
            job = self.service.create_job(
                user=self.user,
                job_type=Job.JobType.WORD_TO_PDF,
                file_id='550e8400-e29b-41d4-a716-446655440000',
                original_filename=f'test{i}.docx',
                input_format='docx',
                file_size=1024,
            )
            job.mark_processing()
            if i < 2:
                job.mark_completed(
                    output_filename=f'test{i}.pdf',
                    conversion_time_ms=1000 * (i + 1),
                )

        stats = self.service.get_user_stats(self.user)
        self.assertEqual(stats['total_jobs'], 3)
        # All 3 are completed because mark_completed is called for i=0,1
        # and the third one stays in PROCESSING
        self.assertEqual(stats['completed_jobs'], 2)
        self.assertEqual(stats['processing_jobs'], 1)
        self.assertGreater(stats['total_conversions_ms'], 0)


class JobValidationTests(TestCase):
    """Test job validation"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.service = JobService()

    def test_create_job_with_different_types(self):
        """Test creating jobs with different job types"""
        job_types = [
            Job.JobType.WORD_TO_PDF,
            Job.JobType.PPT_TO_PDF,
            Job.JobType.EXCEL_TO_PDF,
            Job.JobType.PDF_TO_WORD,
            Job.JobType.PDF_MERGE,
            Job.JobType.PDF_COMPRESS,
        ]
        
        for job_type in job_types:
            job = self.service.create_job(
                user=self.user,
                job_type=job_type,
                file_id='550e8400-e29b-41d4-a716-446655440000',
                original_filename=f'test.{job_type.split("_")[-1].lower()}',
                input_format=job_type.split("_")[-1].lower(),
                file_size=1024,
            )
            self.assertEqual(job.job_type, job_type)

    def test_job_expiration(self):
        """Test that jobs have expiration date"""
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        self.assertIsNotNone(job.expires_at)
        self.assertGreater(job.expires_at, timezone.now())


class JobQueryTests(TestCase):
    """Test job querying"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.other_user = User.objects.create_user(
            username='otheruser', password='otherpass123', email='other@test.com'
        )
        self.service = JobService()

    def test_user_isolation(self):
        """Test that users can only see their own jobs"""
        # Create jobs for both users
        job1 = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='user1.docx',
            input_format='docx',
            file_size=1024,
        )
        job2 = self.service.create_job(
            user=self.other_user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='user2.docx',
            input_format='docx',
            file_size=1024,
        )

        # User 1 should only see their job
        user1_jobs = self.service.get_user_jobs(self.user)
        self.assertEqual(len(user1_jobs), 1)
        self.assertEqual(user1_jobs[0].id, job1.id)

        # User 2 should only see their job
        user2_jobs = self.service.get_user_jobs(self.other_user)
        self.assertEqual(len(user2_jobs), 1)
        self.assertEqual(user2_jobs[0].id, job2.id)

    def test_user_cannot_access_other_user_job(self):
        """Test that user cannot access other user's job"""
        job = self.service.create_job(
            user=self.other_user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='other.docx',
            input_format='docx',
            file_size=1024,
        )
        
        # User 1 should not find User 2's job
        found_job = self.service.get_job(str(job.id), self.user)
        self.assertIsNone(found_job)
