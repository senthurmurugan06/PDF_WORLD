"""
Validation Service.
Validates input files and output results.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Optional

from ..config.settings import settings
from ..models.schemas import ConversionJob, InputFormat, OutputFormat
from ..utils.logger import ServiceLogger
from ..utils.sanitizer import validate_extension

logger = ServiceLogger("libreoffice-service.validation")

# MIME type mappings
MIME_TYPES: dict[str, list[str]] = {
    "docx": [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
    ],
    "doc": ["application/msword", "application/x-msword"],
    "xlsx": [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/zip",
    ],
    "xls": ["application/vnd.ms-excel", "application/x-excel"],
    "pptx": [
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "application/zip",
    ],
    "ppt": ["application/vnd.ms-powerpoint", "application/x-mspowerpoint"],
    "rtf": ["application/rtf", "text/rtf"],
    "odt": ["application/vnd.oasis.opendocument.text", "application/zip"],
    "ods": ["application/vnd.oasis.opendocument.spreadsheet", "application/zip"],
    "odp": ["application/vnd.oasis.opendocument.presentation", "application/zip"],
    "txt": ["text/plain"],
    "html": ["text/html", "application/xhtml+xml"],
    "csv": ["text/csv", "application/csv"],
}

# Magic bytes for format detection
MAGIC_BYTES: dict[str, list[bytes]] = {
    "docx": [b"PK\x03\x04"],  # ZIP signature (OOXML)
    "doc": [b"\xd0\xcf\x11\xe0"],  # OLE2 signature
    "xlsx": [b"PK\x03\x04"],
    "xls": [b"\xd0\xcf\x11\xe0"],
    "pptx": [b"PK\x03\x04"],
    "ppt": [b"\xd0\xcf\x11\xe0"],
    "rtf": [b"{\\rtf"],
    "odt": [b"PK\x03\x04"],
    "ods": [b"PK\x03\x04"],
    "odp": [b"PK\x03\x04"],
    "txt": [],
    "html": [b"<!DOCTYPE", b"<html", b"<HTML"],
    "csv": [],
}


class ValidationService:
    """Validates input files and conversion output."""

    def __init__(self) -> None:
        self.allowed_extensions = settings.security.allowed_extensions
        self.max_file_size_mb = settings.storage.max_file_size_mb
        self.enable_virus_scan = settings.security.enable_virus_scan_hook

    def validate_input_file(
        self,
        filename: str,
        file_size: int,
        content_type: Optional[str] = None,
        file_content: Optional[bytes] = None,
    ) -> None:
        """
        Validate an input file for conversion.

        Args:
            filename: Original filename
            file_size: File size in bytes
            content_type: MIME content type
            file_content: File content bytes for magic byte detection

        Raises:
            ValidationError: If validation fails
        """
        # Validate extension
        if not validate_extension(filename, self.allowed_extensions):
            raise ValidationError(
                f"File extension not supported. Allowed: {', '.join(self.allowed_extensions)}"
            )

        # Validate file size
        max_size_bytes = self.max_file_size_mb * 1024 * 1024
        if file_size > max_size_bytes:
            raise ValidationError(
                f"File size {file_size / 1024 / 1024:.1f}MB exceeds maximum {self.max_file_size_mb}MB"
            )

        if file_size == 0:
            raise ValidationError("File is empty")

        # Validate content type if provided
        if content_type and not self._validate_content_type(filename, content_type):
            logger.warning(
                f"Content type mismatch: {content_type} for {filename}",
                filename=filename,
                content_type=content_type,
            )

        # Validate magic bytes if content provided
        if file_content and not self._validate_magic_bytes(filename, file_content):
            logger.warning(
                f"Magic bytes mismatch for {filename}",
                filename=filename,
            )

        logger.info(f"Input file validated: {filename}", filename=filename, file_size=file_size)

    def _validate_content_type(self, filename: str, content_type: Optional[str]) -> bool:
        """Validate MIME content type matches filename."""
        if not content_type:
            return True

        from ..utils.sanitizer import detect_format
        detected_format = detect_format(filename, content_type)
        return detected_format is not None

    def _validate_magic_bytes(self, filename: str, content: bytes) -> bool:
        """Validate file magic bytes match expected format."""
        from ..utils.sanitizer import detect_format
        detected_format = detect_format(filename)

        if not detected_format:
            return True

        expected_magic = MAGIC_BYTES.get(detected_format, [])
        if not expected_magic:
            return True

        return any(content.startswith(magic) for magic in expected_magic)

    def validate_output(self, output_path: str, expected_format: OutputFormat) -> None:
        """
        Validate the conversion output.

        Args:
            output_path: Path to the output file
            expected_format: Expected output format

        Raises:
            ValidationError: If output is invalid
        """
        if not settings.quality.enable_output_validation:
            return

        # Check file exists
        if not os.path.exists(output_path):
            raise ValidationError("Output file does not exist")

        # Check file size
        file_size = os.path.getsize(output_path)
        if file_size < settings.quality.min_file_size_bytes:
            raise ValidationError(
                f"Output file too small ({file_size} bytes), expected at least {settings.quality.min_file_size_bytes} bytes"
            )

        # Validate PDF-specific properties
        if expected_format in (OutputFormat.PDF, OutputFormat.PDF_A):
            self._validate_pdf_output(output_path)

        logger.info(f"Output validated: {output_path}", output_path=output_path)

    def _validate_pdf_output(self, file_path: str) -> None:
        """Validate PDF output file."""
        try:
            with open(file_path, "rb") as f:
                header = f.read(len(settings.quality.expected_pdf_header))

            if header != settings.quality.expected_pdf_header:
                raise ValidationError("Output is not a valid PDF file (bad header)")

        except IOError as e:
            raise ValidationError(f"Failed to read output file: {e}")

    def validate_format_compatibility(
        self,
        input_format: InputFormat,
        output_format: OutputFormat,
    ) -> None:
        """Validate that input/output format combination is supported."""
        # All input formats can convert to PDF
        if output_format in (OutputFormat.PDF, OutputFormat.PDF_A):
            return

        # For image outputs, only certain formats work well
        image_compatible = {
            InputFormat.PPTX, InputFormat.PPT,
            InputFormat.ODP,
        }

        if output_format in (OutputFormat.PNG, OutputFormat.JPEG, OutputFormat.SVG):
            if input_format not in image_compatible:
                logger.warning(
                    f"Format {input_format.value} -> {output_format.value} may have limited support",
                    input_format=input_format.value,
                    output_format=output_format.value,
                )


class ValidationError(Exception):
    """Exception raised when validation fails."""
    pass
