"""
PDFWorld Django Settings - Staging

Staging uses production-like settings with isolated database,
relaxed rate limits, and staging-specific configuration.
"""

from .production import *

# Staging overrides
DEBUG = False

# Staging database — use separate DB name or SQLite for local staging
import os
STAGING_DB_NAME = os.getenv('STAGING_DB_NAME', 'pdfworld_staging')
if os.getenv('STAGING_USE_SQLITE', 'true').lower() == 'true':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': os.path.join(BASE_DIR, 'db_staging.sqlite3'),
        }
    }

# Staging CORS
CORS_ALLOWED_ORIGINS = os.getenv('CORS_ALLOWED_ORIGINS', 'http://localhost:3000').split(',')

# Staging CSRF
CSRF_TRUSTED_ORIGINS = os.getenv('CSRF_TRUSTED_ORIGINS', 'http://localhost:3000').split(',')

# Relaxed rate limiting for staging testing
REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'] = {
    'anon': '200/hour',
    'user': '2000/hour',
    'conversion': '100/minute',
    'upload': '100/minute',
}

# Staging Celery — use local Redis
CELERY_BROKER_URL = os.getenv('CELERY_BROKER_URL', 'redis://127.0.0.1:6379/0')
CELERY_RESULT_BACKEND = os.getenv('CELERY_RESULT_BACKEND', 'redis://127.0.0.1:6379/0')

# Staging logging — verbose for debugging
LOGGING['handlers']['console']['level'] = 'DEBUG'
if '' in LOGGING.get('loggers', {}):
    LOGGING['loggers']['']['level'] = 'INFO'
LOGGING['loggers']['apps']['level'] = 'DEBUG'

# Staging Stripe — use test keys from env
STRIPE_SECRET_KEY = os.getenv('STRIPE_SECRET_KEY', '')
STRIPE_PUBLISHABLE_KEY = os.getenv('STRIPE_PUBLISHABLE_KEY', '')
STRIPE_WEBHOOK_SECRET = os.getenv('STRIPE_WEBHOOK_SECRET', '')

# Staging storage — use Supabase test bucket
SUPABASE_STORAGE_BUCKET = os.getenv('SUPABASE_STORAGE_BUCKET', 'pdfworld-staging')

# Sentry environment tag
SENTRY_ENVIRONMENT = os.getenv('SENTRY_ENVIRONMENT', 'staging')

# API docs accessible in staging (admin only)
SPECTACULAR_SETTINGS['SERVE_PERMISSIONS'] = ['rest_framework.permissions.IsAdminUser']
