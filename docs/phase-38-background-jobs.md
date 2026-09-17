# Phase 38: Background Job Queue & Worker Architecture

## Overview

Phase 38 implements a production-grade background job processing system using Celery with Redis as the broker. This enables async processing of PDF conversions, with real-time status tracking, retry logic, and monitoring.

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│  Django API │────▶│   Redis     │
│  (React)    │     │  (Celery)   │     │  (Broker)   │
└─────────────┘     └─────────────┘     └─────────────┘
                           │                    │
                           ▼                    ▼
                    ┌─────────────┐     ┌─────────────┐
                    │   Celery    │     │   Celery    │
                    │   Worker    │     │   Beat      │
                    └─────────────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │ LibreOffice │
                    │   Service   │
                    └─────────────┘
```

## Components

### 1. Job Model (`apps/jobs/models.py`)

- **Job**: Primary job tracking model with UUID primary key
- **JobAuditLog**: Audit trail for state transitions

**Status Flow:**
```
QUEUED → PROCESSING → VALIDATING → COMPLETED
                 ↓            ↓
              FAILED       CANCELLED
                 ↓
              EXPIRED
```

**Job Types:**
- PDF conversions (PDF→Word, PDF→Excel, PDF→PPT)
- Office conversions (Word→PDF, PPT→PDF, Excel→PDF)
- PDF operations (Merge, Split, Compress, Protect, Unlock)
- AI/OCR operations (OCR, Translate, Summarize, Chat)

### 2. Celery Tasks (`apps/jobs/tasks.py`)

- **process_conversion_job**: Main conversion task with progress tracking
- **cleanup_expired_jobs**: Daily cleanup of old jobs
- **recover_stale_jobs**: Recovery of stuck jobs

**Progress Stages:**
```
0%   → QUEUED
10%  → INPUT_VALIDATION
20%  → DOCUMENT_ANALYSIS
30%  → ENGINE_SELECTION
50%  → CONVERSION
75%  → QUALITY_VALIDATION
90%  → OUTPUT_VALIDATION
95%  → STORING_OUTPUT
100% → COMPLETED
```

### 3. Service Layer (`apps/jobs/service.py`)

- **JobService**: High-level job management
  - `create_job()`: Create and queue new job
  - `get_job()`: Retrieve job by ID
  - `get_user_jobs()`: List user's jobs with filters
  - `cancel_job()`: Cancel a running job
  - `get_user_stats()`: Get job statistics

### 4. API Endpoints (`apps/jobs/views.py`)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/jobs/` | GET | List user's jobs |
| `/api/jobs/create/` | POST | Create new job |
| `/api/jobs/{id}/` | GET | Get job status |
| `/api/jobs/{id}/cancel/` | POST | Cancel job |
| `/api/jobs/stats/` | GET | Get job statistics |

### 5. Frontend Components

- **JobStatusCard** (`src/components/JobStatusCard.tsx`): Real-time job status display
- **Dashboard Integration**: Active jobs shown on main dashboard

## Configuration

### Celery Settings (`config/settings/base.py`)

```python
CELERY_BROKER_URL = 'redis://localhost:6379/1'
CELERY_RESULT_BACKEND = 'redis://localhost:6379/1'
CELERY_TASK_ROUTES = {
    'apps.jobs.tasks.process_conversion_job': {'queue': 'conversion'},
    'apps.jobs.tasks.process_pdf_job': {'queue': 'pdf'},
    'apps.jobs.tasks.process_office_job': {'queue': 'office'},
}
CELERY_WORKER_CONCURRENCY = 4
CELERY_TASK_TIME_LIMIT = 600  # 10 minutes
CELERY_TASK_SOFT_TIME_LIMIT = 540  # 9 minutes
```

### Docker Services (`docker-compose.yml`)

```yaml
celery-worker:
  command: celery -A config worker --queues=conversion,pdf,office,ocr,default
  replicas: 2
  resources:
    limits:
      cpus: '2.0'
      memory: 2G

celery-beat:
  command: celery -A config beat --scheduler=django_celery_beat.schedulers:DatabaseScheduler
  replicas: 1

celery-flower:
  command: celery -A config flower --port=5555
  ports:
    - "5555:5555"
```

## Monitoring

### Celery Flower

Access Flower dashboard at `http://localhost:5555` to monitor:
- Worker status and health
- Task execution and success rates
- Queue lengths and processing times
- Worker resource usage

### Structured Logging

All job events are logged with structured data:

```python
logger.info('JOB_STARTED', extra={
    'job_id': str(job_id),
    'task_id': task_id,
    'user_id': job.user_id,
    'job_type': job.job_type,
})
```

**Log Events:**
- `JOB_CREATED` - New job created
- `JOB_QUEUED` - Job queued for processing
- `JOB_STARTED` - Worker started processing
- `JOB_COMPLETED` - Job finished successfully
- `JOB_FAILED` - Job failed with error
- `JOB_CANCELLED` - Job cancelled by user
- `JOB_EXPIRED` - Job expired and cleaned up

## Error Handling

### Error Codes

| Code | Description | Transient |
|------|-------------|-----------|
| `INVALID_FILE` | Invalid or missing file | No |
| `UNSUPPORTED_FORMAT` | File format not supported | No |
| `FILE_TOO_LARGE` | File exceeds size limit | No |
| `CONVERSION_FAILED` | Conversion engine failed | Yes |
| `LIBREOFFICE_UNAVAILABLE` | LibreOffice service down | Yes |
| `CONVERSION_TIMEOUT` | Conversion took too long | Yes |
| `OUTPUT_INVALID` | Output file invalid | No |
| `STORAGE_FAILED` | Storage operation failed | Yes |
| `QUOTA_EXCEEDED` | User quota exceeded | No |
| `JOB_CANCELLED` | User cancelled job | No |
| `INTERNAL_ERROR` | Unexpected error | Yes |

### Retry Logic

Transient errors are retried with exponential backoff:
- Max retries: 3
- Initial delay: 60 seconds
- Backoff multiplier: 2x

## Testing

### Test Coverage

- **36 total tests** covering:
  - Job model state transitions
  - Audit logging
  - Service layer methods
  - API endpoints
  - User isolation
  - Integration scenarios

### Running Tests

```bash
# Run all jobs tests
python manage.py test apps.jobs

# Run integration tests
python manage.py test apps.jobs.tests_integration
```

## Development

### Local Setup

1. Install dependencies:
```bash
pip install celery redis django-celery-beat
```

2. Start Redis:
```bash
redis-server
```

3. Start Celery worker:
```bash
celery -A config worker --loglevel=info
```

4. Start Celery beat (for periodic tasks):
```bash
celery -A config beat --loglevel=info
```

5. Start Flower (optional monitoring):
```bash
celery -A config flower --port=5555
```

## Production Deployment

### Scaling Workers

```bash
# Scale workers
docker-compose up -d --scale celery-worker=4

# Monitor with Flower
open http://localhost:5555
```

### Resource Limits

- **Worker**: 2 CPU cores, 2GB RAM per replica
- **Beat**: 0.5 CPU cores, 256MB RAM
- **Flower**: 0.5 CPU cores, 256MB RAM

### Health Checks

Workers are health-checked every 60 seconds:
```bash
celery -A config inspect ping --timeout=10
```

## Troubleshooting

### Common Issues

1. **Worker not starting**
   - Check Redis connection
   - Verify `CELERY_BROKER_URL` setting

2. **Tasks stuck in QUEUED**
   - Check worker is running
   - Verify task routing

3. **Tasks failing immediately**
   - Check worker logs
   - Verify task dependencies

4. **High memory usage**
   - Reduce `--max-tasks-per-child`
   - Increase worker replicas

### Debug Mode

Run tasks synchronously for debugging:
```python
# In settings
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
```
