# Phase 39: Production Observability + Monitoring + Reliability

## Overview

Phase 39 implements a complete production observability layer for PDFWorld, enabling operators to answer all critical health and operational questions.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      OBSERVABILITY LAYER                     │
├─────────────┬──────────────┬──────────────┬─────────────────┤
│   Logs      │   Metrics    │  Health      │   Alerts        │
│  (JSON)     │ (Prometheus) │  Checks      │   System        │
├─────────────┴──────────────┴──────────────┴─────────────────┤
│                                                             │
│  Frontend → Django → Job → Redis → Celery → Worker →        │
│  Conversion Pipeline → LibreOffice → Validation → Storage   │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  Correlation IDs propagated through entire request lifecycle │
└─────────────────────────────────────────────────────────────┘
```

## Components

### 1. Correlation IDs (`apps/monitoring/middleware.py`)

Every request and job has a unique `request_id` propagated through:
- Frontend → Django → Celery → Worker → Pipeline → Storage
- Added to response headers: `X-Request-ID`
- Stored in thread-local for logging context

### 2. Structured Logging (`apps/monitoring/logging_config.py`)

JSON-compatible logs with fields:
```json
{
  "timestamp": "2026-08-24T05:30:00Z",
  "level": "INFO",
  "service": "pdfworld-api",
  "environment": "production",
  "request_id": "abc123def456",
  "job_id": "job-uuid",
  "task_id": "celery-task-id",
  "user_id": 123,
  "job_type": "WORD_TO_PDF",
  "stage": "CONVERSION",
  "duration_ms": 1500,
  "status": "COMPLETED",
  "message": "Job completed successfully"
}
```

**Sensitive fields automatically redacted:** passwords, tokens, secrets, keys

### 3. Health Checks

| Endpoint | Purpose | Auth |
|----------|---------|------|
| `GET /api/health/` | Basic DB check | Public |
| `GET /api/health/deep/` | All components | Public |
| `GET /api/health/ready/` | Load balancer readiness | Public |
| `GET /api/health/live/` | Process alive | Public |

**Deep health checks:** Database, Redis, Celery, LibreOffice, Storage, Disk, Memory

### 4. Metrics (`apps/monitoring/metrics.py`)

In-memory metrics collector with Prometheus export:

```
GET /api/metrics/          → Prometheus text format
GET /api/metrics/json/     → JSON format
```

**Collected metrics:**
- API request counts, latency, error rates
- Conversion counts by type, duration, success/failure
- Queue depths per queue
- Worker counts
- Error rates by error code

### 5. Monitoring Tasks (Celery Beat)

| Task | Frequency | Purpose |
|------|-----------|---------|
| `check_stuck_jobs` | 5 min | Detect jobs stuck >10min queued, >30min processing |
| `check_conversion_failure_rate` | 10 min | Alert if failure rate >20% |
| `check_worker_health` | 2 min | Detect worker disappearance |
| `check_system_resources` | 5 min | Disk space, memory monitoring |
| `cleanup_old_alerts` | Daily | Remove resolved alerts >30 days |

### 6. Admin Monitoring API

All endpoints require `IsAdminUser` (staff + superuser):

| Endpoint | Purpose |
|----------|---------|
| `GET /api/admin/health/` | Full system health |
| `GET /api/admin/metrics/` | All system metrics |
| `GET /api/admin/jobs/` | Job monitoring summary |
| `GET /api/admin/jobs/{id}/` | Job inspection with audit trail |
| `POST /api/admin/jobs/{id}/retry/` | Retry failed job |
| `POST /api/admin/jobs/{id}/cancel/` | Cancel problematic job |
| `GET /api/admin/workers/` | Celery worker status |
| `GET /api/admin/queues/` | Queue depths |
| `GET /api/admin/audit-log/` | Audit log viewer |
| `GET /api/admin/alerts/` | View alerts |
| `POST /api/admin/alerts/create/` | Create manual alert |
| `POST /api/admin/alerts/{id}/resolve/` | Resolve alert |

### 7. Alert System

**Severity Levels:**
- `INFO` - Informational events
- `WARNING` - Degraded state, needs attention
- `CRITICAL` - System down, immediate action required

**Alert Types:**
- `API_DOWN` - API unreachable
- `DATABASE_UNAVAILABLE` - DB connection failed
- `REDIS_UNAVAILABLE` - Redis connection failed
- `NO_CELERY_WORKERS` - No workers responding
- `QUEUE_OVERLOAD` - Queue depth >100
- `HIGH_CONVERSION_FAILURE_RATE` - Failure rate >20%
- `LIBREOFFICE_UNAVAILABLE` - Conversion engine down
- `STORAGE_FAILURE` - Object storage unreachable
- `HIGH_MEMORY` - Memory usage >80%
- `LOW_DISK_SPACE` - Disk usage >85%
- `STUCK_JOBS` - Jobs stuck in non-terminal states
- `HIGH_LATENCY` - P95 latency exceeding thresholds
- `WORKER_DISAPPEARED` - Celery worker went offline

### 8. Audit Logging

All sensitive operations are logged:
- Job retries and cancellations
- Quota modifications
- User access changes
- System configuration changes
- Admin actions

**Stored fields:** actor, action, target, timestamp, request_id, IP address, result

## Configuration

### Environment Variables

```bash
# Logging
LOG_LEVEL=INFO                    # DEBUG, INFO, WARNING, ERROR, CRITICAL
STRUCTURED_LOGS=false             # true for JSON logs

# Monitoring Thresholds
STUCK_QUEUED_THRESHOLD_MINUTES=10
STUCK_PROCESSING_THRESHOLD_MINUTES=30
FAILURE_RATE_THRESHOLD=0.20
FAILURE_RATE_LOOKBACK_MINUTES=60
```

### Celery Beat Schedule

Monitoring tasks run automatically:
- Stuck job check: every 5 minutes
- Failure rate check: every 10 minutes
- Worker health check: every 2 minutes
- System resources check: every 5 minutes
- Alert cleanup: daily

## File Structure

```
apps/monitoring/
├── __init__.py
├── admin.py              # Django admin registration
├── health_checks.py      # Component health check functions
├── logging_config.py     # Structured JSON logging formatter
├── metrics.py            # In-memory metrics collector
├── middleware.py          # Correlation ID middleware
├── models.py             # AuditLog, AlertRecord, SystemEvent
├── tasks.py              # Celery monitoring tasks
├── tests.py              # 49 tests
├── urls.py               # URL configuration
└── views.py              # Health, metrics, admin endpoints
```

## Usage

### Check System Health

```bash
# Basic health
curl http://localhost:8000/api/health/

# Deep health (all components)
curl http://localhost:8000/api/health/deep/

# Readiness (for load balancers)
curl http://localhost:8000/api/health/ready/
```

### View Metrics

```bash
# Prometheus format
curl http://localhost:8000/api/metrics/

# JSON format
curl http://localhost:8000/api/metrics/json/
```

### Admin Operations

```bash
# System health (requires admin)
curl -H "Authorization: Bearer <token>" http://localhost:8000/api/admin/health/

# Job inspection
curl -H "Authorization: Bearer <token>" http://localhost:8000/api/admin/jobs/<job-id>/

# Retry failed job
curl -X POST -H "Authorization: Bearer <token>" http://localhost:8000/api/admin/jobs/<job-id>/retry/
```

## Testing

```bash
# Run monitoring tests
python manage.py test apps.monitoring

# Run all tests
python manage.py test apps.monitoring apps.jobs apps.usage apps.files
```

**49 monitoring tests covering:**
- Correlation ID propagation
- Metrics collection (counters, histograms, gauges)
- Health check functions
- API endpoints (health, metrics, admin)
- Audit logging
- Alert system
- Structured logging and sensitive field redaction
- Thread safety
- Authorization (admin-only endpoints)

## Troubleshooting

### No Celery Workers

1. Check worker process: `docker ps | grep celery-worker`
2. Check Redis: `redis-cli ping`
3. Check logs: `docker logs pdfworld-celery-worker`

### High Conversion Failure Rate

1. Check LibreOffice: `curl http://localhost:8000/api/v1/health`
2. Check disk space: `df -h`
3. Check worker logs for errors

### Stuck Jobs

1. View stuck jobs: `GET /api/admin/jobs/?status=QUEUED`
2. Check worker health: `GET /api/admin/workers/`
3. Retry or cancel stuck jobs via admin API

### Memory Issues

1. Check memory: `GET /api/health/deep/` → memory check
2. Reduce worker concurrency: `CELERY_WORKER_CONCURRENCY=2`
3. Check for memory leaks in conversion pipeline
