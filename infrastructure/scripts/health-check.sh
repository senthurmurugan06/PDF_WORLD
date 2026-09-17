#!/bin/bash
# ============================================================
# PDFWorld Health Check Script
# ============================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check service health
check_service() {
    local service=$1
    local url=$2
    
    log_info "Checking ${service}..."
    
    if curl -sf "${url}" > /dev/null 2>&1; then
        log_info "${service} is healthy"
        return 0
    else
        log_error "${service} is unhealthy"
        return 1
    fi
}

# Main
echo "=========================================="
echo "PDFWorld Health Check"
echo "=========================================="

# Check API
check_service "API" "http://localhost:3000/api/health"

# Check LibreOffice
check_service "LibreOffice" "http://localhost:8000/api/v1/health"

# Check Redis
if command -v redis-cli &> /dev/null; then
    if redis-cli ping | grep -q "PONG"; then
        log_info "Redis is healthy"
    else
        log_error "Redis is unhealthy"
    fi
else
    log_warn "redis-cli not found, skipping Redis check"
fi

# Check PostgreSQL
if command -v pg_isready &> /dev/null; then
    if pg_isready -h localhost -p 5432 -U pdfworld > /dev/null 2>&1; then
        log_info "PostgreSQL is healthy"
    else
        log_error "PostgreSQL is unhealthy"
    fi
else
    log_warn "pg_isready not found, skipping PostgreSQL check"
fi

echo "=========================================="
echo "Health check completed"
echo "=========================================="
