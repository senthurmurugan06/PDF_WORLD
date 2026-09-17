"""
Tests for the LibreOffice Conversion Service.
"""

import os
import tempfile
from unittest.mock import MagicMock, patch, AsyncMock

import pytest
from fastapi.testclient import TestClient

from app import create_app
from app.config.settings import load_settings
from app.models.schemas import (
    ConversionJob,
    ConversionQuality,
    InputFormat,
    JobStatus,
    OutputFormat,
)
from app.services import (
    JobService,
    LibreOfficeConverter,
    StorageService,
    ValidationService,
)
from app.utils.sanitizer import (
    detect_format,
    generate_job_id,
    sanitize_filename,
    validate_extension,
)


@pytest.fixture
def app():
    """Create test application."""
    return create_app()


@pytest.fixture
def client(app):
    """Create test client."""
    return TestClient(app)


@pytest.fixture
def job_service():
    """Create job service."""
    return JobService()


@pytest.fixture
def validation_service():
    """Create validation service."""
    return ValidationService()


@pytest.fixture
def storage_service():
    """Create storage service with temp directory."""
    with tempfile.TemporaryDirectory() as tmpdir:
        service = StorageService()
        service.temp_dir = os.path.join(tmpdir, "temp")
        service.output_dir = os.path.join(tmpdir, "output")
        os.makedirs(service.temp_dir, exist_ok=True)
        os.makedirs(service.output_dir, exist_ok=True)
        yield service


# ============================================================
# Sanitizer Tests
# ============================================================


class TestSanitizer:
    """Tests for file sanitizer utilities."""

    def test_sanitize_filename_normal(self):
        result = sanitize_filename("document.docx")
        assert result == "document.docx"

    def test_sanitize_filename_path_traversal(self):
        result = sanitize_filename("../../../etc/passwd")
        assert ".." not in result
        assert "/" not in result

    def test_sanitize_filename_special_chars(self):
        result = sanitize_filename('file<>:"/\\|?*.docx')
        assert "<" not in result
        assert ">" not in result
        assert ":" not in result
        assert '"' not in result

    def test_sanitize_filename_empty(self):
        result = sanitize_filename("")
        assert result.startswith("document_")

    def test_sanitize_filename_long(self):
        long_name = "a" * 300 + ".docx"
        result = sanitize_filename(long_name)
        assert len(result) <= 255

    def test_validate_extension_valid(self):
        assert validate_extension("doc.docx", (".docx", ".xlsx")) is True

    def test_validate_extension_invalid(self):
        assert validate_extension("file.exe", (".docx", ".xlsx")) is False

    def test_detect_format_docx(self):
        assert detect_format("document.docx") == "docx"

    def test_detect_format_xlsx(self):
        assert detect_format("spreadsheet.xlsx") == "xlsx"

    def test_detect_format_pptx(self):
        assert detect_format("presentation.pptx") == "pptx"

    def test_detect_format_with_mime(self):
        mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        assert detect_format("file.docx", mime) == "docx"

    def test_generate_job_id(self):
        job_id = generate_job_id()
        assert len(job_id) == 36
        assert "-" in job_id


# ============================================================
# Job Service Tests
# ============================================================


class TestJobService:
    """Tests for job service."""

    def test_create_job(self, job_service: JobService):
        job = job_service.create_job(
            input_format=InputFormat.DOCX,
            output_format=OutputFormat.PDF,
        )
        assert job.job_id
        assert job.status == JobStatus.PENDING
        assert job.input_format == InputFormat.DOCX
        assert job.output_format == OutputFormat.PDF

    def test_get_job(self, job_service: JobService):
        job = job_service.create_job(
            input_format=InputFormat.DOCX,
        )
        retrieved = job_service.get_job(job.job_id)
        assert retrieved is not None
        assert retrieved.job_id == job.job_id

    def test_get_nonexistent_job(self, job_service: JobService):
        assert job_service.get_job("nonexistent") is None

    def test_update_job_status_running(self, job_service: JobService):
        job = job_service.create_job(input_format=InputFormat.DOCX)
        updated = job_service.update_job_status(job.job_id, JobStatus.RUNNING)
        assert updated is not None
        assert updated.status == JobStatus.RUNNING
        assert updated.started_at is not None

    def test_update_job_status_completed(self, job_service: JobService):
        job = job_service.create_job(input_format=InputFormat.DOCX)
        job_service.update_job_status(job.job_id, JobStatus.RUNNING)
        updated = job_service.update_job_status(job.job_id, JobStatus.COMPLETED)
        assert updated.status == JobStatus.COMPLETED
        assert updated.completed_at is not None
        assert updated.progress == 100

    def test_update_job_status_failed(self, job_service: JobService):
        job = job_service.create_job(input_format=InputFormat.DOCX)
        updated = job_service.update_job_status(
            job.job_id, JobStatus.FAILED, error="Test error"
        )
        assert updated.status == JobStatus.FAILED
        assert updated.error == "Test error"

    def test_cancel_job(self, job_service: JobService):
        job = job_service.create_job(input_format=InputFormat.DOCX)
        success = job_service.cancel_job(job.job_id)
        assert success is True
        cancelled = job_service.get_job(job.job_id)
        assert cancelled.status == JobStatus.CANCELLED

    def test_cancel_completed_job_fails(self, job_service: JobService):
        job = job_service.create_job(input_format=InputFormat.DOCX)
        job_service.update_job_status(job.job_id, JobStatus.COMPLETED)
        success = job_service.cancel_job(job.job_id)
        assert success is False

    def test_get_queue_length(self, job_service: JobService):
        job_service.create_job(input_format=InputFormat.DOCX)
        job_service.create_job(input_format=InputFormat.XLSX)
        assert job_service.get_queue_length() == 2

    def test_get_running_count(self, job_service: JobService):
        job1 = job_service.create_job(input_format=InputFormat.DOCX)
        job_service.create_job(input_format=InputFormat.XLSX)
        job_service.update_job_status(job1.job_id, JobStatus.RUNNING)
        assert job_service.get_running_count() == 1

    def test_get_all_jobs(self, job_service: JobService):
        job_service.create_job(input_format=InputFormat.DOCX)
        job_service.create_job(input_format=InputFormat.XLSX)
        jobs = job_service.get_all_jobs()
        assert len(jobs) == 2

    def test_job_eviction(self, job_service: JobService):
        job_service._max_jobs = 5
        for _ in range(10):
            job = job_service.create_job(input_format=InputFormat.DOCX)
            job_service.update_job_status(job.job_id, JobStatus.COMPLETED)
        assert len(job_service._jobs) <= 5


# ============================================================
# Validation Service Tests
# ============================================================


class TestValidationService:
    """Tests for validation service."""

    def test_validate_input_file_valid(self, validation_service: ValidationService):
        validation_service.validate_input_file(
            filename="test.docx",
            file_size=1024,
        )

    def test_validate_input_file_invalid_extension(self, validation_service: ValidationService):
        with pytest.raises(Exception):
            validation_service.validate_input_file(
                filename="test.exe",
                file_size=1024,
            )

    def test_validate_input_file_empty(self, validation_service: ValidationService):
        with pytest.raises(Exception):
            validation_service.validate_input_file(
                filename="test.docx",
                file_size=0,
            )

    def test_validate_input_file_too_large(self, validation_service: ValidationService):
        with pytest.raises(Exception):
            validation_service.validate_input_file(
                filename="test.docx",
                file_size=500 * 1024 * 1024,
            )

    def test_validate_format_compatibility(self, validation_service: ValidationService):
        # Should not raise
        validation_service.validate_format_compatibility(
            InputFormat.DOCX,
            OutputFormat.PDF,
        )


# ============================================================
# Storage Service Tests
# ============================================================


class TestStorageService:
    """Tests for storage service."""

    def test_save_upload(self, storage_service: StorageService):
        content = b"test content"
        path = storage_service.save_upload(content, "test.docx", "job-123")
        assert os.path.exists(path)
        with open(path, "rb") as f:
            assert f.read() == content

    def test_get_output_filename(self, storage_service: StorageService):
        filename = storage_service.get_output_filename("job-123", "test.docx", "pdf")
        assert filename == "test.pdf"

    def test_cleanup_job(self, storage_service: StorageService):
        storage_service.save_upload(b"content", "test.docx", "job-clean")
        storage_service.cleanup_job("job-clean")
        assert not os.path.exists(
            os.path.join(storage_service.temp_dir, "job-clean")
        )

    def test_get_storage_stats(self, storage_service: StorageService):
        stats = storage_service.get_storage_stats()
        assert "temp_dir_size_mb" in stats
        assert "output_dir_size_mb" in stats


# ============================================================
# API Tests
# ============================================================


class TestAPI:
    """Tests for API endpoints."""

    def test_health_check(self, client):
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        assert "libreoffice_version" in data

    def test_version_info(self, client):
        response = client.get("/api/v1/version")
        assert response.status_code == 200
        data = response.json()
        assert "service_name" in data
        assert "version" in data

    def test_root_endpoint(self, client):
        response = client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert "service" in data

    def test_metrics_endpoint(self, client):
        response = client.get("/api/v1/metrics")
        assert response.status_code == 200
        data = response.json()
        assert "total_conversions" in data
        assert "success_rate" in data

    def test_jobs_list(self, client):
        response = client.get("/api/v1/jobs")
        assert response.status_code == 200
        data = response.json()
        assert "jobs" in data

    def test_job_not_found(self, client):
        response = client.get("/api/v1/jobs/nonexistent")
        assert response.status_code == 404


# ============================================================
# Settings Tests
# ============================================================


class TestSettings:
    """Tests for configuration settings."""

    def test_load_settings(self):
        settings = load_settings()
        assert settings.libreoffice.binary_path
        assert settings.storage.temp_dir
        assert settings.worker.max_concurrent_workers > 0

    def test_settings_defaults(self):
        settings = load_settings()
        assert settings.libreoffice.timeout == 300
        assert settings.storage.max_file_size_mb == 200
        assert settings.security.rate_limit_per_minute == 60
