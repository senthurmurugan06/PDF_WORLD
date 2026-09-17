"""
PDFWorld Django Settings - Base
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from django.core.exceptions import ImproperlyConfigured

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent.parent

# SECURITY: Secret key must be provided via environment variable
SECRET_KEY = os.getenv('DJANGO_SECRET_KEY')
if not SECRET_KEY:
    raise ImproperlyConfigured(
        'DJANGO_SECRET_KEY environment variable is required. '
        'Generate one with: python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"'
    )

DEBUG = os.getenv('DJANGO_DEBUG', 'False').lower() in ('true', '1', 'yes')

ALLOWED_HOSTS = os.getenv('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1').split(',')

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third party apps
    'rest_framework',
    'corsheaders',
    'django_filters',
    'drf_spectacular',
    'django_celery_beat',
    # Local apps
    'apps.authentication',
    'apps.users',
    'apps.conversions',
    'apps.files',
    'apps.usage',
    'apps.health',
    'apps.dashboard',
    'apps.jobs',
    'apps.monitoring',
    'apps.security',
    'apps.performance',
    'apps.disaster_recovery',
    'apps.api_security',
    'apps.billing',
    'apps.operations',
    'apps.api_versions',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'apps.monitoring.middleware.CorrelationIDMiddleware',
    'apps.api_versions.middleware.APIVersionMiddleware',
    'apps.security.middleware.SecurityHeadersMiddleware',
    'apps.security.middleware.PathTraversalProtectionMiddleware',
    'apps.security.middleware.RequestSizeLimitMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('POSTGRES_DB', 'pdfworld'),
        'USER': os.getenv('POSTGRES_USER', 'pdfworld'),
        'PASSWORD': os.getenv('POSTGRES_PASSWORD', ''),
        'HOST': os.getenv('POSTGRES_HOST', 'localhost'),
        'PORT': os.getenv('POSTGRES_PORT', '5432'),
        'CONN_MAX_AGE': 600,
        'OPTIONS': {
            'connect_timeout': 10,
        },
    }
}

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'apps.authentication.backends.SupabaseJWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '50/hour',
        'user': '500/hour',
    },
    'EXCEPTION_HANDLER': 'apps.usage.exceptions.custom_exception_handler',
}

# CORS - Security hardened
CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = os.getenv('CORS_ALLOWED_ORIGINS', 'http://localhost:5173').split(',')
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
    'x-request-id',
]

# Content Security Policy (for API responses)
CONTENT_SECURITY_POLICY = {
    'default-src': "'self'",
    'script-src': "'self'",
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' data: https:",
    'connect-src': "'self'",
    'frame-ancestors': "'none'",
}

# Supabase Configuration
SUPABASE_URL = os.getenv('SUPABASE_URL', '')
SUPABASE_ANON_KEY = os.getenv('SUPABASE_ANON_KEY', '')
SUPABASE_JWT_SECRET = os.getenv('SUPABASE_JWT_SECRET', '')
SUPABASE_SERVICE_ROLE_KEY = os.getenv('SUPABASE_SERVICE_ROLE_KEY', '')

# API Documentation
SPECTACULAR_SETTINGS = {
    'TITLE': 'PDFWorld API',
    'DESCRIPTION': 'PDFWorld Django Backend API',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
    'TAGS': [
        {'name': 'auth', 'description': 'Authentication endpoints'},
        {'name': 'users', 'description': 'User profile endpoints'},
        {'name': 'conversions', 'description': 'Conversion history endpoints'},
        {'name': 'usage', 'description': 'Usage tracking endpoints'},
        {'name': 'health', 'description': 'Health check endpoints'},
        {'name': 'versions', 'description': 'API versioning endpoints'},
    ],
    'PUBLIC_MODIFIERS': [],
    'ENUM_NAME_OVERRIDES': {},
    'VERSIONING': 'Path-based versioning (v1, v2, ...)',
}

# File Upload Settings
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10MB
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10MB

# File Storage Settings
FILE_EXPIRATION_DAYS = int(os.getenv('FILE_EXPIRATION_DAYS', '30'))

# Redis Configuration
REDIS_URL = os.getenv('REDIS_URL', 'redis://127.0.0.1:6379/0')

# Global Concurrency Limit
MAX_GLOBAL_CONCURRENT_CONVERSIONS = int(os.getenv('MAX_GLOBAL_CONCURRENT_CONVERSIONS', '50'))

# Celery Configuration
CELERY_BROKER_URL = os.getenv('CELERY_BROKER_URL', REDIS_URL)
CELERY_RESULT_BACKEND = os.getenv('CELERY_RESULT_BACKEND', REDIS_URL)
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = 'UTC'
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 600  # Hard timeout: 10 minutes
CELERY_TASK_SOFT_TIME_LIMIT = 540  # Soft timeout: 9 minutes
CELERY_WORKER_PREFETCH_MULTIPLIER = 1  # Fair scheduling
CELERY_WORKER_CONCURRENCY = int(os.getenv('CELERY_WORKER_CONCURRENCY', '4'))
CELERY_TASK_ROUTES = {
    'apps.jobs.tasks.process_conversion_job': {'queue': 'conversion'},
    'apps.jobs.tasks.process_pdf_job': {'queue': 'pdf'},
    'apps.jobs.tasks.process_office_job': {'queue': 'office'},
    'apps.jobs.tasks.process_ocr_job': {'queue': 'ocr'},
    'apps.jobs.tasks.cleanup_expired_jobs': {'queue': 'default'},
}
CELERY_TASK_DEFAULT_QUEUE = 'default'
CELERY_TASK_QUEUES = {
    'default': {'routing_key': 'default'},
    'conversion': {'routing_key': 'conversion'},
    'pdf': {'routing_key': 'pdf'},
    'office': {'routing_key': 'office'},
    'ocr': {'routing_key': 'ocr'},
    'ai': {'routing_key': 'ai'},
    'heavy': {'routing_key': 'heavy'},
}

# Celery Beat Schedule (Periodic Tasks)
CELERY_BEAT_SCHEDULE = {
    'cleanup-expired-jobs': {
        'task': 'apps.jobs.tasks.cleanup_expired_jobs',
        'schedule': 86400.0,  # Daily
        'options': {'queue': 'default'},
    },
    'recover-stale-jobs': {
        'task': 'apps.jobs.tasks.recover_stale_jobs',
        'schedule': 1800.0,  # Every 30 minutes
        'options': {'queue': 'default'},
    },
    # Monitoring tasks
    'check-stuck-jobs': {
        'task': 'apps.monitoring.tasks.check_stuck_jobs',
        'schedule': 300.0,  # Every 5 minutes
        'options': {'queue': 'default'},
    },
    'check-conversion-failure-rate': {
        'task': 'apps.monitoring.tasks.check_conversion_failure_rate',
        'schedule': 600.0,  # Every 10 minutes
        'options': {'queue': 'default'},
    },
    'check-worker-health': {
        'task': 'apps.monitoring.tasks.check_worker_health',
        'schedule': 120.0,  # Every 2 minutes
        'options': {'queue': 'default'},
    },
    'check-system-resources': {
        'task': 'apps.monitoring.tasks.check_system_resources',
        'schedule': 300.0,  # Every 5 minutes
        'options': {'queue': 'default'},
    },
    'cleanup-old-alerts': {
        'task': 'apps.monitoring.tasks.cleanup_old_alerts',
        'schedule': 86400.0,  # Daily
        'options': {'queue': 'default'},
    },
}
CELERY_BEAT_SCHEDULER = 'django_celery_beat.schedulers:DatabaseScheduler'

# Logging - Structured JSON for production
LOG_LEVEL = os.getenv('LOG_LEVEL', 'INFO')
STRUCTURED_LOGS = os.getenv('STRUCTURED_LOGS', 'false').lower() == 'true'

if STRUCTURED_LOGS:
    LOGGING_FORMATTER = {
        '()': 'apps.monitoring.logging_config.StructuredFormatter',
    }
else:
    LOGGING_FORMATTER = {
        'format': '{levelname} {asctime} {module} [{request_id}] {message}',
        'style': '{',
    }

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'structured': LOGGING_FORMATTER,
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
            'formatter': 'structured' if STRUCTURED_LOGS else 'verbose',
            'filters': ['request_context'],
        },
    },
    'root': {
        'handlers': ['console'],
        'level': LOG_LEVEL,
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': 'WARNING',
            'propagate': False,
        },
        'django.request': {
            'handlers': ['console'],
            'level': LOG_LEVEL,
            'propagate': False,
        },
        'apps': {
            'handlers': ['console'],
            'level': LOG_LEVEL,
            'propagate': False,
        },
        'jobs': {
            'handlers': ['console'],
            'level': LOG_LEVEL,
            'propagate': False,
        },
        'monitoring': {
            'handlers': ['console'],
            'level': LOG_LEVEL,
            'propagate': False,
        },
        'celery': {
            'handlers': ['console'],
            'level': LOG_LEVEL,
            'propagate': False,
        },
    },
}
