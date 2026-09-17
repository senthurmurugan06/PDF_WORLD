# ============================================================
# PDFWorld LibreOffice Service - Production Docker Build
# ============================================================

FROM python:3.12-slim AS production

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libreoffice \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    fonts-liberation \
    fonts-dejavu-core \
    fonts-noto-cjk \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY server/libreoffice-service/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

# Copy application code
COPY server/libreoffice-service/ /app/

WORKDIR /app

# Create temp directories
RUN mkdir -p /tmp/pdfworld/libreoffice /tmp/pdfworld/output && \
    chown -R libreoffice:libreoffice /tmp/pdfworld

# Create non-root user
RUN groupadd -r libreoffice && \
    useradd -r -g libreoffice libreoffice && \
    chown -R libreoffice:libreoffice /app

USER libreoffice

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD curl -f http://localhost:8000/api/v1/health || exit 1

# Start application
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
