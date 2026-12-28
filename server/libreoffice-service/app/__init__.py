"""
PDFWorld LibreOffice Conversion Service.

Exports the FastAPI application so both entry points work:
    uvicorn app.main:app --host 0.0.0.0 --port 8000
    uvicorn app:app      --host 0.0.0.0 --port 8000
"""

from .main import app, create_app, get_services

__all__ = ["app", "create_app", "get_services"]
