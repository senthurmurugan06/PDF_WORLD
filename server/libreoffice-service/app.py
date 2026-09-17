"""
PDFWorld LibreOffice Conversion Service.
FastAPI application providing high-fidelity document conversion.
"""

from __future__ import annotations

import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api import convert_router, health_router, jobs_router, metrics_router
from .config.settings import settings
from .services import (
    CleanupService,
    JobService,
    LibreOfficeConverter,
    StorageService,
    ValidationService,
)
from .utils.logger import ServiceLogger

logger = ServiceLogger("libreoffice-service", level=settings.monitoring.log_level)

# Global service references
_services: dict[str, Any] = {}


def get_services() -> dict[str, Any]:
    """Get the service instances."""
    return _services


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    logger.info("Starting LibreOffice Conversion Service")

    # Initialize services
    _services["converter"] = LibreOfficeConverter()
    _services["validation"] = ValidationService()
    _services["storage"] = StorageService()
    _services["jobs"] = JobService()

    # Start cleanup service
    _services["cleanup"] = CleanupService(
        storage_service=_services["storage"],
        job_service=_services["jobs"],
    )
    _services["cleanup"].start()

    # Log LibreOffice version
    lo_version = _services["converter"].get_version()
    logger.info(f"LibreOffice version: {lo_version}")
    logger.info(f"Service started on {settings.api.host}:{settings.api.port}")

    yield

    # Shutdown
    logger.info("Shutting down LibreOffice Conversion Service")
    _services["cleanup"].stop()
    logger.info("Service stopped")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(
        title="PDFWorld LibreOffice Conversion Service",
        description=(
            "Enterprise-grade document conversion service using LibreOffice headless mode. "
            "Supports conversion of DOCX, XLSX, PPTX, and other formats to high-quality PDFs."
        ),
        version="1.0.0",
        docs_url=settings.api.docs_url,
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.api.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Request timing middleware
    @app.middleware("http")
    async def add_timing_header(request: Request, call_next):
        start_time = time.time()
        response = await call_next(request)
        duration_ms = (time.time() - start_time) * 1000
        response.headers["X-Response-Time"] = f"{duration_ms:.2f}ms"
        response.headers["X-Service"] = "libreoffice-conversion"
        return response

    # Exception handlers
    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        logger.error(f"Unhandled exception: {exc}", exc_info=True)
        return JSONResponse(
            status_code=500,
            content={
                "error": "Internal server error",
                "detail": str(exc),
                "code": "INTERNAL_ERROR",
            },
        )

    # Register routers
    prefix = settings.api.api_prefix
    app.include_router(health_router, prefix=prefix, tags=["Health"])
    app.include_router(convert_router, prefix=prefix, tags=["Conversion"])
    app.include_router(jobs_router, prefix=prefix, tags=["Jobs"])
    app.include_router(metrics_router, prefix=prefix, tags=["Metrics"])

    # Root endpoint
    @app.get("/")
    async def root():
        return {
            "service": "PDFWorld LibreOffice Conversion Service",
            "version": "1.0.0",
            "docs": settings.api.docs_url,
            "health": f"{prefix}/health",
        }

    return app


# Create the application
app = create_app()
