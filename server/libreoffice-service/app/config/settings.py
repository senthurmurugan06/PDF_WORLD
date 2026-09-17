"""
Configuration settings for LibreOffice Conversion Service.
All settings are loaded from environment variables with sensible defaults.
"""

import os
from pathlib import Path
from dataclasses import dataclass, field
from typing import Optional


@dataclass(frozen=True)
class LibreOfficeSettings:
    """LibreOffice configuration."""
    binary_path: str = "soffice"
    headless: bool = True
    timeout: int = 300
    max_retries: int = 3
    retry_delay: float = 1.0
    env_flags: str = "-env:UserInstallation=file:///tmp/libreoffice_home"
    disable_javascript: bool = True
    disable_update_check: bool = True
    disable_first_start: bool = True
    convert_to_pdf_args: list[str] = field(default_factory=lambda: [
        "--convert-to", "pdf",
        "--outdir", "{output_dir}",
        "{input_file}",
    ])


@dataclass(frozen=True)
class StorageSettings:
    """Storage configuration."""
    temp_dir: str = "/tmp/pdfworld/libreoffice"
    output_dir: str = "/tmp/pdfworld/output"
    max_file_size_mb: int = 200
    cleanup_interval_seconds: int = 300
    max_age_seconds: int = 3600


@dataclass(frozen=True)
class WorkerSettings:
    """Worker pool configuration."""
    max_concurrent_workers: int = 4
    max_queue_size: int = 100
    worker_timeout: int = 600
    enable_monitoring: bool = True


@dataclass(frozen=True)
class SecuritySettings:
    """Security configuration."""
    rate_limit_per_minute: int = 60
    allowed_extensions: tuple[str, ...] = (
        ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".ppt",
        ".rtf", ".odt", ".ods", ".odp", ".txt", ".html", ".csv",
    )
    enable_virus_scan_hook: bool = False
    scan_command: str = "clamscan --no-summary"
    path_traversal_protection: bool = True
    sandbox_execution: bool = True


@dataclass(frozen=True)
class QualitySettings:
    """Quality validation configuration."""
    enable_output_validation: bool = True
    min_page_count: int = 1
    max_page_count: int = 5000
    min_file_size_bytes: int = 1024
    expected_pdf_header: bytes = b"%PDF"
    enable_similarity_check: bool = False


@dataclass(frozen=True)
class MonitoringSettings:
    """Monitoring configuration."""
    enable_metrics: bool = True
    metrics_port: int = 9090
    log_level: str = "INFO"
    enable_structured_logging: bool = True
    enable_libreoffice_output_log: bool = True


@dataclass(frozen=True)
class APISettings:
    """API configuration."""
    host: str = "0.0.0.0"
    port: int = 8000
    workers: int = 1
    reload: bool = False
    cors_origins: tuple[str, ...] = ("*",)
    api_prefix: str = "/api/v1"
    docs_url: str = "/docs"
    health_check_path: str = "/health"


@dataclass(frozen=True)
class Settings:
    """Main application settings."""
    libreoffice: LibreOfficeSettings = field(default_factory=LibreOfficeSettings)
    storage: StorageSettings = field(default_factory=StorageSettings)
    worker: WorkerSettings = field(default_factory=WorkerSettings)
    security: SecuritySettings = field(default_factory=SecuritySettings)
    quality: QualitySettings = field(default_factory=QualitySettings)
    monitoring: MonitoringSettings = field(default_factory=MonitoringSettings)
    api: APISettings = field(default_factory=APISettings)


def load_settings() -> Settings:
    """Load settings from environment variables."""
    return Settings(
        libreoffice=LibreOfficeSettings(
            binary_path=os.getenv("LIBREOFFICE_PATH", "soffice"),
            timeout=int(os.getenv("LIBREOFFICE_TIMEOUT", "300")),
            max_retries=int(os.getenv("LIBREOFFICE_MAX_RETRIES", "3")),
        ),
        storage=StorageSettings(
            temp_dir=os.getenv("TEMP_DIR", "/tmp/pdfworld/libreoffice"),
            output_dir=os.getenv("OUTPUT_DIR", "/tmp/pdfworld/output"),
            max_file_size_mb=int(os.getenv("MAX_FILE_SIZE_MB", "200")),
            cleanup_interval_seconds=int(os.getenv("CLEANUP_INTERVAL", "300")),
        ),
        worker=WorkerSettings(
            max_concurrent_workers=int(os.getenv("MAX_WORKERS", "4")),
            max_queue_size=int(os.getenv("MAX_QUEUE_SIZE", "100")),
            worker_timeout=int(os.getenv("WORKER_TIMEOUT", "600")),
        ),
        security=SecuritySettings(
            rate_limit_per_minute=int(os.getenv("RATE_LIMIT", "60")),
            enable_virus_scan_hook=os.getenv("ENABLE_VIRUS_SCAN", "false").lower() == "true",
        ),
        quality=QualitySettings(
            enable_output_validation=os.getenv("ENABLE_OUTPUT_VALIDATION", "true").lower() == "true",
            enable_similarity_check=os.getenv("ENABLE_SIMILARITY_CHECK", "false").lower() == "true",
        ),
        monitoring=MonitoringSettings(
            enable_metrics=os.getenv("ENABLE_METRICS", "true").lower() == "true",
            log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        ),
        api=APISettings(
            host=os.getenv("API_HOST", "0.0.0.0"),
            port=int(os.getenv("API_PORT", "8000")),
            workers=int(os.getenv("API_WORKERS", "1")),
            reload=os.getenv("API_RELOAD", "false").lower() == "true",
        ),
    )


# Singleton settings instance
settings = load_settings()
