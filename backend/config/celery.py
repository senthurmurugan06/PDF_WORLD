"""
PDFWorld Celery Application

Configures Celery for background job processing.
Uses Redis as broker and result backend.
"""

import os
from celery import Celery

# Set the default Django settings module
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.development')

# Create the Celery application
app = Celery('pdfworld')

# Read configuration from Django settings
app.config_from_object('django.conf:settings', namespace='CELERY')

# Auto-discover tasks in all installed apps
app.autodiscover_tasks()


@app.task(bind=True, ignore_result=True)
def debug_task(self):
    """Debug task for testing Celery setup"""
    print(f'Request: {self.request!r}')


@app.task(name='celery.ping')
def ping():
    """Health check task for monitoring worker availability"""
    return 'pong'
