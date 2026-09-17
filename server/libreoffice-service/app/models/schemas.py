"""
Pydantic models for API request/response schemas.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class InputFormat(str, Enum):
    """Supported input formats."""
    DOCX = "docx"
    DOC = "doc"
    XLSX = "xlsx"
    XLS = "xls"
    PPTX = "pptx"
    PPT = "ppt"
    RTF = "rtf"
    ODT = "odt"
    ODS = "ods"
    ODP = "odp"
    TXT = "txt"
    HTML = "html"
    CSV = "csv"


class OutputFormat(str, Enum):
    """Supported output formats."""
    PDF = "pdf"
    PDF_A = "pdf/a"
    PNG = "png"
    JPEG = "jpeg"
    SVG = "svg"


class ConversionQuality(str, Enum):
    """Conversion quality levels."""
    DRAFT = "draft"
    STANDARD = "standard"
    HIGH = "high"
    PRESENTATION = "presentation"


class JobStatus(str, Enum):
    """Job status values."""
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ConversionRequest(BaseModel):
    """Request model for document conversion."""
    input_format: InputFormat = Field(..., description="Input document format")
    output_format: OutputFormat = Field(default=OutputFormat.PDF, description="Output format")
    quality: ConversionQuality = Field(default=ConversionQuality.STANDARD, description="Conversion quality")
    pdf_compliance: Optional[str] = Field(default=None, description="PDF/A compliance level")
    timeout: Optional[int] = Field(default=None, ge=1, le=3600, description="Timeout in seconds")
    callback_url: Optional[str] = Field(default=None, description="Webhook URL for async notification")

    @field_validator("pdf_compliance")
    @classmethod
    def validate_pdf_compliance(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in ("1a", "1b", "2a", "2b", "2u", "3a", "3b", "3u"):
            raise ValueError(f"Invalid PDF compliance level: {v}")
        return v


class ConversionResponse(BaseModel):
    """Response model for conversion request."""
    job_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    status: JobStatus = JobStatus.PENDING
    message: str = "Conversion job submitted"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    estimated_duration: Optional[int] = Field(default=None, description="Estimated duration in seconds")


class JobStatusResponse(BaseModel):
    """Response model for job status query."""
    job_id: str
    status: JobStatus
    progress: int = Field(ge=0, le=100, description="Progress percentage")
    created_at: datetime
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    input_filename: Optional[str] = None
    input_format: Optional[str] = None
    output_format: Optional[str] = None
    output_filename: Optional[str] = None
    file_size_bytes: Optional[int] = None
    error: Optional[str] = None
    retry_count: int = 0


class JobCancelResponse(BaseModel):
    """Response model for job cancellation."""
    job_id: str
    status: JobStatus = JobStatus.CANCELLED
    message: str = "Job cancelled successfully"


class HealthResponse(BaseModel):
    """Response model for health check."""
    status: str = "healthy"
    libreoffice_version: str = "unknown"
    service_uptime_seconds: float = 0.0
    memory_usage_mb: float = 0.0
    cpu_usage_percent: float = 0.0
    queue_length: int = 0
    running_jobs: int = 0
    completed_jobs: int = 0
    failed_jobs: int = 0
    checked_at: datetime = Field(default_factory=datetime.utcnow)


class VersionResponse(BaseModel):
    """Response model for version endpoint."""
    service_name: str = "PDFWorld LibreOffice Conversion Service"
    version: str = "1.0.0"
    libreoffice_version: str = "unknown"
    python_version: str = "unknown"
    api_version: str = "v1"


class MetricsResponse(BaseModel):
    """Response model for metrics endpoint."""
    total_conversions: int = 0
    successful_conversions: int = 0
    failed_conversions: int = 0
    success_rate: float = 0.0
    average_conversion_time_ms: float = 0.0
    p95_conversion_time_ms: float = 0.0
    p99_conversion_time_ms: float = 0.0
    memory_usage_mb: float = 0.0
    cpu_usage_percent: float = 0.0
    queue_size: int = 0
    active_workers: int = 0
    uptime_seconds: float = 0.0


class ErrorResponse(BaseModel):
    """Error response model."""
    error: str
    detail: Optional[str] = None
    code: str = "CONVERSION_ERROR"
    job_id: Optional[str] = None


class ConversionJob(BaseModel):
    """Internal model for a conversion job."""
    job_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    status: JobStatus = JobStatus.PENDING
    progress: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    input_filename: Optional[str] = None
    input_format: Optional[InputFormat] = None
    output_format: Optional[OutputFormat] = None
    output_filename: Optional[str] = None
    output_path: Optional[str] = None
    file_size_bytes: Optional[int] = None
    quality: ConversionQuality = ConversionQuality.STANDARD
    pdf_compliance: Optional[str] = None
    timeout: int = 300
    error: Optional[str] = None
    retry_count: int = 0
    callback_url: Optional[str] = None
    worker_id: Optional[int] = None
    libreoffice_output: Optional[str] = None
    conversion_time_ms: Optional[float] = None
