"""
PDFWorld Jobs App - Tests
"""

from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from .models import Job, JobAuditLog
from .service import JobService


class JobModelTests(TestCase):
    """Test Job model methods"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.job = Job.objects.create(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            original_filename='test.docx',
            input_format='docx',
            target_format='pdf',
            file_size=1024,
            status=Job.Status.QUEUED,
        )

    def test_mark_processing(self):
        self.job.mark_processing()
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, Job.Status.PROCESSING)
        self.assertEqual(self.job.progress, 10)
        self.assertEqual(self.job.current_stage, 'PROCESSING')
        self.assertIsNotNone(self.job.started_at)

    def test_mark_validating(self):
        self.job.mark_validating()
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, Job.Status.VALIDATING)
        self.assertEqual(self.job.progress, 75)

    def test_mark_completed(self):
        self.job.mark_completed(
            output_filename='test.pdf',
            output_file_size=2048,
            output_storage_path='users/1/output/test.pdf',
            quality_score=0.95,
            page_count=5,
            conversion_time_ms=1500,
            engine='libreoffice',
        )
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, Job.Status.COMPLETED)
        self.assertEqual(self.job.progress, 100)
        self.assertEqual(self.job.output_filename, 'test.pdf')
        self.assertEqual(self.job.output_file_size, 2048)
        self.assertEqual(self.job.quality_score, 0.95)
        self.assertEqual(self.job.page_count, 5)
        self.assertEqual(self.job.conversion_time_ms, 1500)
        self.assertEqual(self.job.engine, 'libreoffice')
        self.assertIsNotNone(self.job.completed_at)

    def test_mark_failed(self):
        self.job.mark_failed(
            error_code=Job.ErrorCode.CONVERSION_FAILED,
            error_message='LibreOffice not available',
            error_details={'exit_code': 1},
        )
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, Job.Status.FAILED)
        self.assertEqual(self.job.error_code, Job.ErrorCode.CONVERSION_FAILED)
        self.assertEqual(self.job.error_message, 'LibreOffice not available')
        self.assertEqual(self.job.error_details, {'exit_code': 1})

    def test_mark_cancelled(self):
        self.job.mark_cancelled()
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, Job.Status.CANCELLED)
        self.assertEqual(self.job.error_code, Job.ErrorCode.JOB_CANCELLED)
        self.assertIsNotNone(self.job.completed_at)

    def test_mark_expired(self):
        self.job.mark_expired()
        self.job.refresh_from_db()
        self.assertEqual(self.job.status, Job.Status.EXPIRED)

    def test_is_terminal(self):
        # Non-terminal states
        self.job.status = Job.Status.QUEUED
        self.assertFalse(self.job.is_terminal)

        self.job.status = Job.Status.PROCESSING
        self.assertFalse(self.job.is_terminal)

        # Terminal states
        self.job.status = Job.Status.COMPLETED
        self.assertTrue(self.job.is_terminal)

        self.job.status = Job.Status.FAILED
        self.assertTrue(self.job.is_terminal)

        self.job.status = Job.Status.CANCELLED
        self.assertTrue(self.job.is_terminal)

        self.job.status = Job.Status.EXPIRED
        self.assertTrue(self.job.is_terminal)

    def test_update_progress(self):
        self.job.update_progress(50, 'CONVERSION')
        self.job.refresh_from_db()
        self.assertEqual(self.job.progress, 50)
        self.assertEqual(self.job.current_stage, 'CONVERSION')

    def test_processing_time_seconds(self):
        self.job.mark_processing()
        self.job.mark_completed()
        self.job.refresh_from_db()
        self.assertIsNotNone(self.job.processing_time_seconds)
        self.assertGreater(self.job.processing_time_seconds, 0)

    def test_processing_time_seconds_not_started(self):
        self.assertIsNone(self.job.processing_time_seconds)

    def test_str_representation(self):
        self.assertIn(self.job.job_type, str(self.job))
        self.assertIn(self.job.status, str(self.job))

    def test_uuid_primary_key(self):
        """Job ID should be a UUID"""
        self.assertIsNotNone(self.job.id)
        self.assertEqual(len(str(self.job.id)), 36)  # UUID with dashes


class JobAuditLogTests(TestCase):
    """Test JobAuditLog model"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.job = Job.objects.create(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            original_filename='test.docx',
            input_format='docx',
            target_format='pdf',
            file_size=1024,
            status=Job.Status.QUEUED,
        )

    def test_create_audit_log(self):
        log = JobAuditLog.objects.create(
            job=self.job,
            from_status='',
            to_status=Job.Status.QUEUED,
            message='Job created',
            metadata={'user_id': self.user.id},
        )
        self.assertIsNotNone(log.id)
        self.assertEqual(log.from_status, '')
        self.assertEqual(log.to_status, Job.Status.QUEUED)

    def test_str_representation(self):
        log = JobAuditLog.objects.create(
            job=self.job,
            from_status=Job.Status.QUEUED,
            to_status=Job.Status.PROCESSING,
        )
        self.assertIn(str(self.job.id), str(log))


class JobServiceTests(TestCase):
    """Test JobService"""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.service = JobService()

    def test_create_job(self):
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        self.assertIsNotNone(job)
        self.assertEqual(job.user, self.user)
        self.assertEqual(job.job_type, Job.JobType.WORD_TO_PDF)
        self.assertEqual(job.status, Job.Status.QUEUED)
        self.assertIsNotNone(job.expires_at)

    def test_get_job(self):
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        retrieved = self.service.get_job(str(job.id), self.user)
        self.assertIsNotNone(retrieved)
        self.assertEqual(str(retrieved.id), str(job.id))

    def test_get_job_not_found(self):
        import uuid
        fake_id = str(uuid.uuid4())
        retrieved = self.service.get_job(fake_id, self.user)
        self.assertIsNone(retrieved)

    def test_get_user_jobs(self):
        # Create multiple jobs
        for i in range(3):
            self.service.create_job(
                user=self.user,
                job_type=Job.JobType.WORD_TO_PDF,
                file_id='550e8400-e29b-41d4-a716-446655440000',
                original_filename=f'test{i}.docx',
                input_format='docx',
                file_size=1024,
            )
        jobs = self.service.get_user_jobs(self.user)
        self.assertEqual(len(jobs), 3)

    def test_cancel_job(self):
        job = self.service.create_job(
            user=self.user,
            job_type=Job.JobType.WORD_TO_PDF,
            file_id='550e8400-e29b-41d4-a716-446655440000',
            original_filename='test.docx',
            input_format='docx',
            file_size=1024,
        )
        success = self.service.cancel_job(str(job.id), self.user)
        self.assertTrue(success)
        job.refresh_from_db()
        self.assertEqual(job.status, Job.Status.CANCELLED)

    def test_cancel_nonexistent_job(self):
        import uuid
        fake_id = str(uuid.uuid4())
        success = self.service.cancel_job(fake_id, self.user)
        self.assertFalse(success)

    def test_get_user_stats(self):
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
        stats = self.service.get_user_stats(self.user)
        self.assertEqual(stats['total_jobs'], 3)


class JobAPITests(TestCase):
    """Test Job API endpoints"""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='testuser', password='testpass123', email='test@test.com'
        )
        self.client.force_authenticate(user=self.user)

    def test_job_list(self):
        response = self.client.get('/api/jobs/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('results', response.data)

    def test_job_stats(self):
        response = self.client.get('/api/jobs/stats/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('total_jobs', response.data)

    def test_job_status_not_found(self):
        import uuid
        fake_id = uuid.uuid4()
        response = self.client.get(f'/api/jobs/{fake_id}/')
        self.assertEqual(response.status_code, 404)
