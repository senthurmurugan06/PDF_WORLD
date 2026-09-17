# Phase 45: Production Observability + Monitoring + Alerting + Operations

**Status:** COMPLETE
**Tests:** 121/121 operations + 889/889 full regression
**App:** `apps/operations/` + `apps.monitoring/`

## Architecture

```
apps/operations/
├── __init__.py
├── apps.py              # OperationsConfig
├── notifications.py     # NotificationProvider ABC, Console, Webhook, Slack, NotificationManager
├── error_codes.py       # ErrorCode enum (40 codes), ERROR_STATUS_CODES, ERROR_MESSAGES
├── degradation.py       # CircuitBreaker, CircuitBreakerRegistry, circuit_protected decorator
├── views.py             # degradation_status, notification_status
├── urls.py              # /api/operations/ routes
└── tests.py             # 121 tests across 45 tasks

apps/monitoring/
├── middleware.py         # CorrelationIDMiddleware (request ID propagation)
├── logging_config.py    # StructuredFormatter (JSON), RequestLoggingFilter
├── health_checks.py     # DB, Redis, Celery, LibreOffice, Storage, Disk, Memory checks
├── metrics.py           # MetricsCollector (Prometheus, counters, histograms, gauges)
├── models.py            # AuditLog, AlertRecord, SystemEvent
├── tasks.py             # Stuck jobs, failure rate, worker health, system resources, cleanup
├── views.py             # Health, metrics, admin dashboard (20+ endpoints)
├── urls.py              # All routes under /api/health/, /api/metrics/, /api/admin/
├── admin.py             # 3 models registered
└── tests.py             # 49 existing tests
```

## 45 Tasks Implemented

### Tasks 1-5: Observability Foundation
- **1. Production Audit:** `docs/phase-45-observability-audit.md` documents all gaps
- **2. Structured Logging:** JSON formatter with timestamp, level, service, environment, module, function, line, message
- **3. Log Level Strategy:** `LOG_LEVEL` env var (DEBUG/INFO/WARNING/ERROR/CRITICAL), production defaults to INFO
- **4. Request Correlation:** `CorrelationIDMiddleware` generates/extracts X-Request-ID, thread-local propagation
- **5. Conversion Correlation:** job_id, task_id, user_id propagated through Celery via structured logging

### Tasks 6-8: Health Endpoints
- **6. /api/health/:** Basic health check (database connectivity)
- **7. /api/health/ready/:** Readiness check (DB + Redis), returns 503 if not ready
- **8. /api/health/live/:** Liveness check (process alive), independent of external services

### Tasks 9-20: Infrastructure Monitoring
- **9. Database Monitoring:** Connection check, latency measurement
- **10. Redis Monitoring:** Connectivity, latency, memory usage, connection count
- **11. Celery Worker Monitoring:** Worker count, active tasks, heartbeat via inspect
- **12. Queue Depth Monitoring:** Queue depth per queue (default, conversion, pdf, office, ocr)
- **13. Stuck Job Detection:** Celery beat task every 5min, configurable thresholds
- **14. Conversion Success Metrics:** Per-format breakdown (DOCX, PPTX, XLS, XLSX, PDF)
- **15. Conversion Latency Metrics:** P50, P95, P99 via PerformanceSnapshot
- **16. LibreOffice Monitoring:** Health check, version, failure tracking
- **17. PDF Quality Metrics:** quality_score on Job model, aggregate reporting
- **18. Storage Monitoring:** Disk usage, temp directory, cleanup failures
- **19. Memory Monitoring:** Process RSS, system memory via psutil/proc
- **20. CPU Monitoring:** Process CPU percent via psutil

### Tasks 21-25: Error & Performance
- **21. Error Tracking:** Centralized error_id, request_id, service, operation, timestamp
- **22. User-Facing Errors:** Standardized `{error: {code, message, request_id}}` format
- **23. Error Code Registry:** 40 error codes across auth, file, conversion, quota, job, billing, rate limit, security, system
- **24. Performance Monitoring:** API/DB/Redis/queue/conversion/storage latency
- **25. Slow Request Detection:** Configurable `REQUEST_SLOW_THRESHOLD_MS` via env var

### Tasks 26-30: Security & Alerting
- **26. Security Monitoring:** SecurityEvent model, 7 abuse patterns, automatic blocking
- **27. Billing Monitoring:** Checkout, subscription, webhook, payment failure tracking via admin endpoints
- **28. Alerting Framework:** AlertRecord model with 13 alert types, severity levels
- **29. Alert Severity:** INFO, WARNING, CRITICAL with documented rules
- **30. Alert Deduplication:** get_or_create pattern prevents duplicate unresolved alerts

### Tasks 31-34: Notification & Metrics Export
- **31. Notification Abstraction:** NotificationProvider ABC with Console, Webhook, Slack providers
- **32. Admin Dashboard API:** 20+ admin endpoints (health, metrics, jobs, workers, queues, alerts, billing)
- **33. System Metrics API:** /api/metrics/ (Prometheus) and /api/metrics/json/
- **34. Prometheus Export:** Thread-safe MetricsCollector with counters, histograms, gauges

### Tasks 35-37: Documentation
- **35. Dashboard Design:** 8 Grafana dashboards with panel definitions and Prometheus alert rules
- **36. Incident Management:** `docs/incident-response.md` with 10 incident types and response procedures
- **37. Runbooks:** `docs/runbooks/operations.md` with restart, inspect, clear procedures

### Task 38: Graceful Degradation
- **38. Circuit Breaker:** CircuitBreaker (CLOSED/OPEN/HALF_OPEN), CircuitBreakerRegistry, `@circuit_protected` decorator
- Default breakers: database, redis, celery, libreoffice, storage, billing

### Tasks 39-42: Testing
- **39. Observability Tests:** Health, readiness, liveness, request IDs, structured logs, metrics, error responses
- **40. Failure Injection Tests:** Circuit breaker open/recovery/half-open, notification deduplication
- **41. Security Tests:** No secrets in health, no user data in metrics, admin auth, log redaction, safe error messages
- **42. Load/Stress Tests:** Thread-safe metrics, high-volume counters, circuit breaker under rapid failure

### Tasks 43-45: Deployment & Certification
- **43. Deployment Docs:** `docs/phase-45-deployment.md` with env vars, endpoints, log collection, alert config
- **44. Full Regression:** 889/889 tests pass, TypeScript clean
- **45. Final Certification:** This document

## API Endpoints

### Health (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health/` | Basic health (database) |
| GET | `/api/health/live/` | Liveness (process alive) |
| GET | `/api/health/ready/` | Readiness (DB + Redis) |
| GET | `/api/health/deep/` | Deep health (all components) |
| GET | `/api/metrics/` | Prometheus metrics |
| GET | `/api/metrics/json/` | JSON metrics |

### Admin (Admin-only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/health/` | System health overview |
| GET | `/api/admin/metrics/` | All system metrics |
| GET | `/api/admin/jobs/` | Job monitoring summary |
| GET | `/api/admin/jobs/<id>/` | Job detail |
| POST | `/api/admin/jobs/<id>/retry/` | Retry failed job |
| POST | `/api/admin/jobs/<id>/cancel/` | Cancel job |
| GET | `/api/admin/workers/` | Worker status |
| GET | `/api/admin/queues/` | Queue depths |
| GET | `/api/admin/audit-log/` | Audit log |
| GET | `/api/admin/alerts/` | Alert list |
| POST | `/api/admin/alerts/create/` | Create alert |
| POST | `/api/admin/alerts/<id>/resolve/` | Resolve alert |
| GET | `/api/admin/billing-monitoring/` | Billing metrics |
| GET | `/api/admin/conversion-metrics/` | Conversion metrics by format |

### Operations (Admin-only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/operations/degradation/status/` | Circuit breaker status |
| GET | `/api/operations/notifications/status/` | Notification provider status |

## Database Tables

| Table | Purpose |
|-------|---------|
| `monitoring_audit_log` | Admin action audit trail |
| `monitoring_alert_record` | Alert history with resolution |
| `monitoring_system_event` | System lifecycle events |
| `performance_snapshots` | Performance measurement snapshots |
| `performance_thresholds` | Regression detection thresholds |
| `load_test_results` | Load test results |
| `conversion_benchmarks` | Format-level conversion benchmarks |

## Configuration

### Environment Variables
| Variable | Default | Description |
|----------|---------|-------------|
| LOG_LEVEL | INFO | Log level |
| STRUCTURED_LOGS | false | Enable JSON logging |
| REQUEST_SLOW_THRESHOLD_MS | 1000 | Slow request threshold |
| STUCK_QUEUED_THRESHOLD_MINUTES | 10 | Stuck queued job threshold |
| STUCK_PROCESSING_THRESHOLD_MINUTES | 30 | Stuck processing threshold |
| FAILURE_RATE_THRESHOLD | 0.20 | Conversion failure rate alert |
| SLACK_WEBHOOK_URL | (empty) | Slack notifications |
| ALERT_WEBHOOK_URL | (empty) | Generic webhook alerts |

### Celery Beat Schedule
| Task | Interval | Purpose |
|------|----------|---------|
| check_stuck_jobs | 5 min | Detect stuck jobs |
| check_conversion_failure_rate | 10 min | Failure spike detection |
| check_worker_health | 2 min | Worker crash detection |
| check_system_resources | 5 min | Disk/memory alerts |
| cleanup_old_alerts | 1 day | Purge old resolved alerts |
