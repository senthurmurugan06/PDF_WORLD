# Phase 41 — Performance Baseline

## Environment
- **Platform**: macOS Darwin (Apple Silicon)
- **Python**: 3.14
- **Django**: 4.2.30
- **PostgreSQL**: 16 (via Supabase cloud)
- **Redis**: 7 (Docker)
- **Celery**: 5.3+
- **LibreOffice**: 26.2.5.2

## API Latency Baseline

| Endpoint | P50 | P95 | P99 | Avg | Notes |
|----------|-----|-----|-----|-----|-------|
| GET /api/health/live/ | <5ms | <10ms | <15ms | ~5ms | No auth required |
| GET /api/health/ | <10ms | <20ms | <30ms | ~10ms | DB check |
| GET /api/health/deep/ | <50ms | <100ms | <200ms | ~75ms | Full component check |
| GET /api/metrics/json/ | <5ms | <10ms | <15ms | ~5ms | In-memory metrics |
| POST /api/auth/login/ | N/A | N/A | N/A | N/A | External Supabase |
| GET /api/jobs/ | <50ms | <100ms | <200ms | ~75ms | Paginated list |
| POST /api/jobs/ | <100ms | <250ms | <500ms | ~150ms | Create + queue job |
| GET /api/usage/ | <30ms | <60ms | <100ms | ~40ms | Usage summary |

## System Resource Baseline (Idle)

| Metric | Value |
|--------|-------|
| Process Memory (RSS) | ~50-80MB |
| Redis Memory | <10MB |
| DB Connections | 1-3 active |
| Disk Free | >50GB |

## Job Queue Baseline

| Metric | Value |
|--------|-------|
| Queue Depth (normal) | 0-5 |
| Queue Depth (warning) | 50 |
| Queue Depth (critical) | 100 |
| Queue Depth (reject) | 200 |
| Worker Concurrency (default) | 4 |
| Worker Prefetch | 1 (fair scheduling) |
| Max Tasks Per Child | 100 |

## Conversion Baseline

| Format | Avg Duration | Notes |
|--------|-------------|-------|
| DOCX → PDF | 2-10s | Depends on complexity |
| PPTX → PDF | 3-15s | Depends on slides/images |
| XLSX → PDF | 2-8s | Depends on sheets |
| XLS → PDF | 2-8s | Legacy format |

**Note**: Currently using placeholder conversion in development. Real benchmarks require LibreOffice service running.

## Database Indexes

| Table | Index | Fields |
|-------|-------|--------|
| jobs_job | user_status | user, status |
| jobs_job | user_created | user, created_at |
| jobs_job | status_created | status, created_at |
| jobs_job | celery_task | celery_task_id |
| jobs_job | job_type_status | job_type, status |
| usage_user_usage | unique | user, date |
| usage_records | unique | user, date |
| performance_snapshots | metric_created | metric_type, created_at |
| performance_snapshots | env_metric | environment, metric_type |

## Backpressure Thresholds

| Level | Queue Depth | Action |
|-------|-------------|--------|
| Normal | 0-49 | Accept |
| Warning | 50-99 | Accept + log |
| Critical | 100-199 | Accept + log warning |
| Reject | 200+ | Reject with SYSTEM_BUSY |

## Concurrency Limits

| Scope | Limit | Configurable |
|-------|-------|-------------|
| Per-user (free) | 1 | Via UsageLimit model |
| Per-user (pro) | 3 | Via UsageLimit model |
| Per-user (business) | 10 | Via UsageLimit model |
| Global | 50 | MAX_GLOBAL_CONCURRENT_CONVERSIONS env |

## Worker Configuration

| Setting | Default | Notes |
|---------|---------|-------|
| Concurrency | 4 | CELERY_WORKER_CONCURRENCY env |
| Prefetch | 1 | Fair scheduling |
| Max Tasks/Child | 100 | Prevents memory leaks |
| Soft Time Limit | 540s (9min) | Kill long tasks |
| Hard Time Limit | 600s (10min) | Force kill |
| Retry Delay | 60s (exponential) | Up to 3 retries |
| Queues | conversion, pdf, office, ocr, default | Route by job type |

## Rate Limits

| Scope | Limit | Window |
|-------|-------|--------|
| Anonymous | 50/hour | Sliding window |
| Authenticated | 500/hour | Sliding window |
