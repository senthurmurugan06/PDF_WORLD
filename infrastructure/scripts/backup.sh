#!/bin/bash
# ============================================================
# PDFWorld Backup Script
# ============================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
BACKUP_DIR="/backups/pdfworld"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=30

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

# Create backup directory
create_backup_dir() {
    mkdir -p "${BACKUP_DIR}"
}

# Backup PostgreSQL
backup_postgres() {
    log_info "Backing up PostgreSQL..."
    
    local backup_file="${BACKUP_DIR}/postgres_${DATE}.sql.gz"
    
    if command -v pg_dump &> /dev/null; then
        pg_dump -h localhost -U pdfworld pdfworld | gzip > "${backup_file}"
        log_info "PostgreSQL backup created: ${backup_file}"
    else
        log_warn "pg_dump not found, skipping PostgreSQL backup"
    fi
}

# Backup Redis
backup_redis() {
    log_info "Backing up Redis..."
    
    local backup_file="${BACKUP_DIR}/redis_${DATE}.rdb"
    
    if command -v redis-cli &> /dev/null; then
        redis-cli BGSAVE
        sleep 2
        cp /var/lib/redis/dump.rdb "${backup_file}"
        log_info "Redis backup created: ${backup_file}"
    else
        log_warn "redis-cli not found, skipping Redis backup"
    fi
}

# Backup uploads
backup_uploads() {
    log_info "Backing up uploads..."
    
    local backup_file="${BACKUP_DIR}/uploads_${DATE}.tar.gz"
    
    if [ -d "/app/uploads" ]; then
        tar -czf "${backup_file}" -C /app uploads
        log_info "Uploads backup created: ${backup_file}"
    else
        log_warn "Uploads directory not found, skipping backup"
    fi
}

# Cleanup old backups
cleanup_old_backups() {
    log_info "Cleaning up old backups..."
    
    find "${BACKUP_DIR}" -type f -mtime +${RETENTION_DAYS} -delete
    
    log_info "Cleanup completed"
}

# Main
echo "=========================================="
echo "PDFWorld Backup"
echo "=========================================="

create_backup_dir
backup_postgres
backup_redis
backup_uploads
cleanup_old_backups

echo "=========================================="
echo "Backup completed"
echo "=========================================="
