"""
PDFWorld Celery Configuration - Development

For local development with Redis.
"""

from .celery import app

__all__ = ('app',)

# Development settings
app.conf.update(
    broker_url='redis://localhost:6379/1',
    result_backend='redis://localhost:6379/1',
    task_always_eager=False,  # Set True to run tasks synchronously for testing
    task_eager_propagates=True,
    worker_concurrency=2,
    worker_prefetch_multiplier=1,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
)
