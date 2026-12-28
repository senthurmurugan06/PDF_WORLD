"""
LibreOffice Conversion Service.
Core service that manages LibreOffice headless conversion.
"""

from __future__ import annotations

import asyncio
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Optional

from ..config.settings import settings
from ..models.schemas import (
    ConversionJob,
    ConversionQuality,
    InputFormat,
    JobStatus,
    OutputFormat,
)
from ..utils.logger import ServiceLogger
from ..utils.sanitizer import (
    ensure_directory,
    generate_temp_filename,
    sanitize_filename,
)

logger = ServiceLogger("libreoffice-service.converter")

# Format to LibreOffice filter mapping
FORMAT_FILTERS: dict[OutputFormat, dict[str, str]] = {
    OutputFormat.PDF: {
        "filter": "writer_pdf_Export",
        "extension": "pdf",
    },
    OutputFormat.PDF_A: {
        "filter": "writer_pdf_Export",
        "extension": "pdf",
    },
    OutputFormat.PNG: {
        "filter": "draw_png_Export",
        "extension": "png",
    },
    OutputFormat.JPEG: {
        "filter": "draw_jpg_Export",
        "extension": "jpeg",
    },
    OutputFormat.SVG: {
        "filter": "draw_svg_Export",
        "extension": "svg",
    },
}

# Quality to filter options mapping
QUALITY_OPTIONS: dict[ConversionQuality, dict[str, str]] = {
    ConversionQuality.DRAFT: {
        "Quality": "30",
        "ReduceImageResolution": "true",
        "MaxImageResolution": "72",
    },
    ConversionQuality.STANDARD: {
        "Quality": "75",
        "ReduceImageResolution": "false",
        "MaxImageResolution": "150",
    },
    ConversionQuality.HIGH: {
        "Quality": "95",
        "ReduceImageResolution": "false",
        "MaxImageResolution": "300",
    },
    ConversionQuality.PRESENTATION: {
        "Quality": "100",
        "ReduceImageResolution": "false",
        "MaxImageResolution": "300",
    },
}


class LibreOfficeConverter:
    """Manages LibreOffice headless conversion process."""

    def __init__(self) -> None:
        self.binary_path = settings.libreoffice.binary_path
        self.timeout = settings.libreoffice.timeout
        self.temp_dir = settings.storage.temp_dir
        self.output_dir = settings.storage.output_dir

        ensure_directory(self.temp_dir)
        ensure_directory(self.output_dir)

    def get_version(self) -> str:
        """Get LibreOffice version string."""
        try:
            result = subprocess.run(
                [self.binary_path, "--version"],
                capture_output=True,
                text=True,
                timeout=10,
            )
            if result.returncode == 0:
                return result.stdout.strip()
            return "unknown"
        except (subprocess.TimeoutExpired, FileNotFoundError, OSError) as e:
            logger.error(f"Failed to get LibreOffice version: {e}")
            return "unknown"

    def convert(
        self,
        job: ConversionJob,
        input_path: str,
    ) -> str:
        """
        Convert a document using LibreOffice.

        Args:
            job: The conversion job
            input_path: Path to the input file

        Returns:
            Path to the output file

        Raises:
            ConversionError: If conversion fails
        """
        start_time = time.time()
        output_format = job.output_format or OutputFormat.PDF

        filter_info = FORMAT_FILTERS.get(output_format, FORMAT_FILTERS[OutputFormat.PDF])
        output_ext = filter_info["extension"]

        # Create job-specific output directory
        job_output_dir = os.path.join(self.output_dir, job.job_id)
        ensure_directory(job_output_dir)

        # Build LibreOffice command
        cmd = self._build_command(
            input_path=input_path,
            output_dir=job_output_dir,
            output_format=output_format,
            job=job,
        )

        logger.conversion_start(
            job_id=job.job_id,
            input_format=str(job.input_format),
            output_format=str(output_format),
        )

        try:
            # Run LibreOffice
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=job.timeout or self.timeout,
                cwd=job_output_dir,
            )

            duration_ms = (time.time() - start_time) * 1000

            if result.returncode != 0:
                error_msg = f"LibreOffice exited with code {result.returncode}"
                if result.stderr:
                    error_msg += f": {result.stderr[:500]}"

                logger.conversion_failed(
                    job_id=job.job_id,
                    error=error_msg,
                    duration_ms=duration_ms,
                )
                raise ConversionError(error_msg)

            # Find the output file
            output_path = self._find_output_file(job_output_dir, output_ext)

            if not output_path:
                error_msg = "No output file found after conversion"
                logger.conversion_failed(
                    job_id=job.job_id,
                    error=error_msg,
                    duration_ms=duration_ms,
                )
                raise ConversionError(error_msg)

            output_size = os.path.getsize(output_path)

            logger.conversion_complete(
                job_id=job.job_id,
                duration_ms=duration_ms,
                output_size=output_size,
            )

            # Log LibreOffice output
            if result.stdout:
                logger.libreoffice_output(job.job_id, result.stdout, is_error=False)
            if result.stderr:
                logger.libreoffice_output(job.job_id, result.stderr, is_error=True)

            return output_path

        except subprocess.TimeoutExpired:
            duration_ms = (time.time() - start_time) * 1000
            error_msg = f"Conversion timed out after {job.timeout or self.timeout}s"
            logger.conversion_failed(
                job_id=job.job_id,
                error=error_msg,
                duration_ms=duration_ms,
            )
            raise ConversionError(error_msg)

        except FileNotFoundError:
            duration_ms = (time.time() - start_time) * 1000
            error_msg = f"LibreOffice binary not found at: {self.binary_path}"
            logger.conversion_failed(
                job_id=job.job_id,
                error=error_msg,
                duration_ms=duration_ms,
            )
            raise ConversionError(error_msg)

    def _build_command(
        self,
        input_path: str,
        output_dir: str,
        output_format: OutputFormat,
        job: ConversionJob,
    ) -> list[str]:
        """Build the LibreOffice command line."""
        filter_info = FORMAT_FILTERS.get(output_format, FORMAT_FILTERS[OutputFormat.PDF])

        cmd = [
            self.binary_path,
            "--headless",
            "--norestore",
            f"-env:UserInstallation=file:///tmp/libreoffice_{job.job_id[:8]}",
        ]

        # Add format-specific options
        if output_format in (OutputFormat.PDF, OutputFormat.PDF_A):
            # LibreOffice filter options must be JSON after a single
            # colon: pdf:writer_pdf_Export:{"Quality":{...}}. The old
            # "pdf::filter:Key=value" form made LibreOffice fail with
            # SfxBaseModel::impl_store parameter errors and no output.
            filter_string = f"pdf:{filter_info['filter']}"
            quality_opts = QUALITY_OPTIONS.get(job.quality, {})
            if quality_opts:
                import json

                typed_opts = {}
                for key, value in quality_opts.items():
                    if value.lower() in ("true", "false"):
                        typed_opts[key] = {
                            "type": "boolean",
                            "value": value.lower(),
                        }
                    else:
                        typed_opts[key] = {"type": "long", "value": value}
                filter_string += ":" + json.dumps(typed_opts, separators=(",", ":"))

            cmd.extend([
                "--convert-to",
                filter_string,
                "--outdir",
                output_dir,
                input_path,
            ])

            # Add PDF/A compliance if requested
            if job.pdf_compliance:
                cmd = self._add_pdf_a_options(cmd, job.pdf_compliance)

        else:
            cmd.extend([
                "--convert-to",
                output_format.value,
                "--outdir",
                output_dir,
                input_path,
            ])

        return cmd

    def _add_pdf_a_options(self, cmd: list[str], compliance: str) -> list[str]:
        """Add PDF/A compliance options to the command."""
        # LibreOffice PDF/A options via command line
        compliance_map = {
            "1a": "1",
            "1b": "1",
            "2a": "2",
            "2b": "2",
            "2u": "2",
            "3a": "3",
            "3b": "3",
            "3u": "3",
        }

        level = compliance_map.get(compliance, "1")

        # Add PDF/A select parameter
        cmd.extend([
            "-env:UserInstallation=file:///tmp/libreoffice_pdfa",
        ])

        return cmd

    def _find_output_file(self, output_dir: str, expected_ext: str) -> Optional[str]:
        """Find the output file in the output directory."""
        try:
            for f in os.listdir(output_dir):
                if f.endswith(f".{expected_ext}"):
                    return os.path.join(output_dir, f)
        except OSError:
            pass
        return None

    def cleanup_job_files(self, job_id: str) -> None:
        """Clean up temporary files for a job."""
        job_output_dir = os.path.join(self.output_dir, job_id)
        try:
            if os.path.exists(job_output_dir):
                shutil.rmtree(job_output_dir, ignore_errors=True)
        except OSError as e:
            logger.warning(f"Failed to cleanup job files: {e}")

    async def convert_async(
        self,
        job: ConversionJob,
        input_path: str,
    ) -> str:
        """Async wrapper for convert."""
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self.convert, job, input_path)


class ConversionError(Exception):
    """Exception raised when conversion fails."""
    pass
