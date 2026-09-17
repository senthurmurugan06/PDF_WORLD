"""
PDFWorld Configuration Package

Celery app is loaded here to ensure it's available when Django starts.
"""

from .celery import app as celery_app

__all__ = ('celery_app',)
