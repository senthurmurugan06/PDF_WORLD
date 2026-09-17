# ============================================================
# PDFWorld LibreOffice Conversion Service - Dockerfile
# Multi-stage build for production deployment
# ============================================================

# Stage 1: Base image with system dependencies
FROM python:3.12-slim AS base

# Prevent Python from writing .pyc files and enable unbuffered output
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    # LibreOffice and dependencies
    libreoffice \
    libreoffice-pdfimport \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    # Utilities
    curl \
    procps \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libxrender1 \
    libfontconfig1 \
    libfreetype6 \
    libxml2 \
    libxslt1.1 \
    libjpeg62-turbo \
    libpng16-16 \
    && rm -rf /var/lib/apt/lists/*

# Stage 2: Python dependencies
FROM base AS deps

WORKDIR /app

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Stage 3: Final image
FROM deps AS production

WORKDIR /app

# Create non-root user for security
RUN groupadd -r libreoffice && useradd -r -g libreoffice -d /app -s /sbin/nologin libreoffice

# Create necessary directories
RUN mkdir -p /tmp/pdfworld/libreoffice /tmp/pdfworld/output /app/logs \
    && chown -R libreoffice:libreoffice /tmp/pdfworld /app/logs

# Copy application code
COPY --chown=libreoffice:libreoffice . .

# Set environment variables
ENV APP_ENV=production \
    LOG_LEVEL=INFO \
    MAX_WORKERS=4 \
    LIBREOFFICE_PATH=soffice \
    TEMP_DIR=/tmp/pdfworld/libreoffice \
    OUTPUT_DIR=/tmp/pdfworld/output \
    API_HOST=0.0.0.0 \
    API_PORT=8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8000/api/v1/health || exit 1

# Expose port
EXPOSE 8000

# Switch to non-root user
USER libreoffice

# Run the application
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
