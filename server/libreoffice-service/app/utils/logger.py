"""
Structured logging for LibreOffice Conversion Service.
"""

import logging
import json
import sys
from datetime import datetime, timezone
from typing import Any, Optional


class StructuredFormatter(logging.Formatter):
    """JSON structured log formatter."""

    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno,
        }

        if hasattr(record, "job_id"):
            log_entry["job_id"] = record.job_id

        if hasattr(record, "duration_ms"):
            log_entry["duration_ms"] = record.duration_ms

        if record.exc_info and record.exc_info[0] is not None:
            log_entry["exception"] = self.formatException(record.exc_info)

        return json.dumps(log_entry, default=str)


class ServiceLogger:
    """Centralized logger for the conversion service."""

    def __init__(self, name: str = "libreoffice-service", level: str = "INFO"):
        self.logger = logging.getLogger(name)
        self.logger.setLevel(getattr(logging, level.upper(), logging.INFO))

        if not self.logger.handlers:
            handler = logging.StreamHandler(sys.stdout)
            handler.setFormatter(StructuredFormatter())
            self.logger.addHandler(handler)

    # Keys that logging.LogRecord reserves; passing them via `extra`
    # raises "Attempt to overwrite ... in LogRecord" at runtime.
    _RESERVED = {
        "name", "msg", "args", "levelname", "levelno", "pathname",
        "filename", "module", "exc_info", "exc_text", "stack_info",
        "lineno", "funcName", "created", "msecs", "relativeCreated",
        "thread", "threadName", "processName", "process", "message",
        "asctime", "taskName",
    }

    @classmethod
    def _safe_extra(cls, kwargs: dict[str, Any]) -> dict[str, Any]:
        return {
            (f"log_{k}" if k in cls._RESERVED else k): v
            for k, v in kwargs.items()
            if k != "exc_info"
        }

    def info(self, message: str, **kwargs: Any) -> None:
        self.logger.info(message, extra=self._safe_extra(kwargs))

    def warning(self, message: str, **kwargs: Any) -> None:
        self.logger.warning(message, extra=self._safe_extra(kwargs))

    def error(self, message: str, **kwargs: Any) -> None:
        exc_info = kwargs.pop("exc_info", None)
        self.logger.error(message, extra=self._safe_extra(kwargs), exc_info=exc_info)

    def debug(self, message: str, **kwargs: Any) -> None:
        self.logger.debug(message, extra=self._safe_extra(kwargs))

    def conversion_start(self, job_id: str, input_format: str, output_format: str) -> None:
        self.info(
            "Conversion started",
            job_id=job_id,
            input_format=input_format,
            output_format=output_format,
        )

    def conversion_complete(
        self,
        job_id: str,
        duration_ms: float,
        output_size: int,
    ) -> None:
        self.info(
            "Conversion completed",
            job_id=job_id,
            duration_ms=duration_ms,
            output_size_bytes=output_size,
        )

    def conversion_failed(self, job_id: str, error: str, duration_ms: float) -> None:
        self.error(
            "Conversion failed",
            job_id=job_id,
            error=error,
            duration_ms=duration_ms,
        )

    def libreoffice_output(self, job_id: str, output: str, is_error: bool = False) -> None:
        level = "error" if is_error else "debug"
        getattr(self, level)(
            f"LibreOffice {'stderr' if is_error else 'stdout'}",
            job_id=job_id,
            libreoffice_output=output[:2000],
        )
