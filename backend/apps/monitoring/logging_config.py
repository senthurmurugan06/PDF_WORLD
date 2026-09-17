"""
PDFWorld Monitoring - Structured Logging Configuration

JSON-compatible structured logging for production observability.
"""

import json
import logging
import os
import sys
from datetime import datetime, timezone


class StructuredFormatter(logging.Formatter):
    """
    JSON structured log formatter.
    
    Outputs one JSON object per log line, compatible with Loki, ELK, etc.
    """

    # Fields to never log (security)
    SENSITIVE_FIELDS = {
        'password', 'token', 'secret', 'key', 'authorization',
        'supabase_service_role_key', 'redis_password', 'database_url',
        'jwt_secret', 'api_key', 'access_token', 'refresh_token',
    }

    def format(self, record):
        log_entry = {
            'timestamp': datetime.now(timezone.utc).isoformat(),
            'level': record.levelname,
            'service': 'pdfworld-api',
            'environment': os.getenv('DJANGO_SETTINGS_MODULE', 'config.settings.development').split('.')[-1],
            'module': record.module,
            'function': record.funcName,
            'line': record.lineno,
            'message': record.getMessage(),
        }

        # Add correlation IDs if available
        try:
            from apps.monitoring.middleware import get_request_id
            request_id = get_request_id()
            if request_id:
                log_entry['request_id'] = request_id
        except ImportError:
            pass

        # Add job/task context if available
        for field in ['job_id', 'task_id', 'user_id', 'job_type', 'stage',
                       'duration_ms', 'status', 'error_code', 'engine',
                       'file_size', 'page_count', 'quality_score']:
            value = getattr(record, field, None)
            if value is not None:
                log_entry[field] = value

        # Add exception info if present
        if record.exc_info and record.exc_info[0]:
            log_entry['exception'] = {
                'type': record.exc_info[0].__name__,
                'message': str(record.exc_info[1]),
                'traceback': self.formatException(record.exc_info),
            }

        # Sanitize sensitive fields
        log_entry = self._sanitize(log_entry)

        return json.dumps(log_entry, default=str)

    def _sanitize(self, data):
        """Remove sensitive fields from log data"""
        if isinstance(data, dict):
            return {
                k: '***REDACTED***' if k.lower() in self.SENSITIVE_FIELDS else self._sanitize(v)
                for k, v in data.items()
            }
        elif isinstance(data, list):
            return [self._sanitize(item) for item in data]
        return data


class RequestLoggingFilter(logging.Filter):
    """Add request context to log records"""

    def filter(self, record):
        try:
            from apps.monitoring.middleware import get_request_id
            record.request_id = get_request_id()
        except ImportError:
            record.request_id = ''
        return True


def get_logging_config():
    """
    Return Django LOGGING configuration with structured JSON output.
    """
    log_level = os.getenv('LOG_LEVEL', 'INFO').upper()
    structured = os.getenv('STRUCTURED_LOGS', 'false').lower() == 'true'

    if structured:
        formatter = {
            '()': 'apps.monitoring.logging_config.StructuredFormatter',
        }
    else:
        formatter = {
            'format': '{levelname} {asctime} {module} [{request_id}] {message}',
            'style': '{',
        }

    return {
        'version': 1,
        'disable_existing_loggers': False,
        'formatters': {
            'structured': formatter,
            'verbose': {
                'format': '{levelname} {asctime} {module} {message}',
                'style': '{',
            },
        },
        'filters': {
            'request_context': {
                '()': 'apps.monitoring.logging_config.RequestLoggingFilter',
            },
        },
        'handlers': {
            'console': {
                'class': 'logging.StreamHandler',
                'formatter': 'structured' if structured else 'verbose',
                'filters': ['request_context'],
                'stream': sys.stdout,
            },
            'file': {
                'class': 'logging.handlers.RotatingFileHandler',
                'filename': os.getenv('LOG_FILE', 'logs/django.log'),
                'maxBytes': 10 * 1024 * 1024,  # 10MB
                'backupCount': 5,
                'formatter': 'structured' if structured else 'verbose',
                'filters': ['request_context'],
            },
        },
        'loggers': {
            'django': {
                'handlers': ['console', 'file'],
                'level': 'WARNING',
                'propagate': False,
            },
            'django.request': {
                'handlers': ['console', 'file'],
                'level': log_level,
                'propagate': False,
            },
            'apps': {
                'handlers': ['console', 'file'],
                'level': log_level,
                'propagate': False,
            },
            'jobs': {
                'handlers': ['console', 'file'],
                'level': log_level,
                'propagate': False,
            },
            'monitoring': {
                'handlers': ['console', 'file'],
                'level': log_level,
                'propagate': False,
            },
            'celery': {
                'handlers': ['console', 'file'],
                'level': log_level,
                'propagate': False,
            },
            'redis': {
                'handlers': ['console'],
                'level': 'WARNING',
                'propagate': False,
            },
        },
        'root': {
            'handlers': ['console', 'file'],
            'level': log_level,
        },
    }
