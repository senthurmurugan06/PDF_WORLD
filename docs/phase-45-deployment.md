# Phase 45: Production Deployment Observability

## Environment Variables

### Required
| Variable | Description | Example |
|----------|-------------|---------|
| DJANGO_SECRET_KEY | Django secret key | (generated) |
| SUPABASE_URL | Supabase project URL | https://xxx.supabase.co |
| SUPABASE_ANON_KEY | Supabase anonymous key | eyJ... |
| SUPABASE_JWT_SECRET | Supabase JWT secret | (from Supabase) |
| SUPABASE_SERVICE_ROLE_KEY | Supabase service role key | eyJ... |

### Observability
| Variable | Default | Description |
|----------|---------|-------------|
| LOG_LEVEL | INFO | Log level (DEBUG/INFO/WARNING/ERROR/CRITICAL) |
| STRUCTURED_LOGS | false | Enable JSON structured logging |
| LOG_FILE | logs/django.log | Log file path |
| REQUEST_SLOW_THRESHOLD_MS | 1000 | Slow request threshold |
| STUCK_QUEUED_THRESHOLD_MINUTES | 10 | Stuck queued job threshold |
| STUCK_PROCESSING_THRESHOLD_MINUTES | 30 | Stuck processing job threshold |
| FAILURE_RATE_THRESHOLD | 0.20 | Conversion failure rate alert threshold |
| FAILURE_RATE_LOOKBACK_MINUTES | 60 | Failure rate lookback window |

### Notification (Optional)
| Variable | Description |
|----------|-------------|
| SLACK_WEBHOOK_URL | Slack webhook for alerts |
| ALERT_WEBHOOK_URL | Generic webhook for alerts |
| PAGERDUTY_KEY | PagerDuty integration key |

### Infrastructure
| Variable | Default | Description |
|----------|---------|-------------|
| REDIS_URL | redis://127.0.0.1:6379/0 | Redis URL |
| CELERY_BROKER_URL | (same as REDIS_URL) | Celery broker |
| CELERY_WORKER_CONCURRENCY | 4 | Worker concurrency |
| MAX_GLOBAL_CONCURRENT_CONVERSIONS | 50 | Global conversion limit |

## Health Endpoints

| Endpoint | Auth | Description |
|----------|------|-------------|
| GET /api/health/ | None | Basic health (database) |
| GET /api/health/live/ | None | Liveness (process alive) |
| GET /api/health/ready/ | None | Readiness (DB + Redis) |
| GET /api/health/deep/ | None | Deep health (all components) |
| GET /api/metrics/ | None | Prometheus metrics |
| GET /api/metrics/json/ | None | JSON metrics |

## Admin Endpoints

| Endpoint | Auth | Description |
|----------|------|-------------|
| GET /api/admin/health/ | Admin | System health overview |
| GET /api/admin/metrics/ | Admin | All system metrics |
| GET /api/admin/jobs/ | Admin | Job monitoring |
| GET /api/admin/workers/ | Admin | Worker status |
| GET /api/admin/queues/ | Admin | Queue depths |
| GET /api/admin/audit-log/ | Admin | Audit log |
| GET /api/admin/alerts/ | Admin | Alert list |
| GET /api/admin/billing-monitoring/ | Admin | Billing metrics |
| GET /api/admin/conversion-metrics/ | Admin | Conversion metrics by format |

## Log Collection

### Docker Compose
Logs are written to stdout (console handler). Collect with:
```yaml
services:
  api:
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

### Production
For production, set STRUCTURED_LOGS=true to enable JSON logging compatible with:
- ELK Stack (Elasticsearch, Logstash, Kibana)
- Grafana Loki
- Datadog
- Splunk

## Alert Configuration

### Celery Beat Monitoring Tasks
| Task | Interval | Purpose |
|------|----------|---------|
| check_stuck_jobs | 5 min | Detect stuck jobs |
| check_conversion_failure_rate | 10 min | Detect failure spikes |
| check_worker_health | 2 min | Detect worker crashes |
| check_system_resources | 5 min | Disk/memory alerts |
| cleanup_old_alerts | 1 day | Purge old alerts |

### External Monitoring
Set environment variables to enable notifications:
```bash
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/xxx
ALERT_WEBHOOK_URL=https://your-webhook-endpoint.com/alerts
```

## Worker Monitoring

Workers are monitored via:
1. Celery inspect ping (every 2 minutes)
2. Active task count
3. Worker heartbeat
4. Stuck job detection

### Worker Logs
```bash
docker compose logs -f celery-worker
```

## LibreOffice Monitoring

LibreOffice is monitored via:
1. Health check endpoint (http://libreoffice:8000/api/v1/health)
2. Conversion failure tracking
3. Conversion latency tracking

### LibreOffice Logs
```bash
docker compose logs -f libreoffice
```

## Metrics Export

### Prometheus
```
GET /api/metrics/
Content-Type: text/plain; version=0.0.4
```

### JSON
```
GET /api/metrics/json/
Content-Type: application/json
```

## Docker Compose Observability Stack

```yaml
# Add to docker-compose.yml for optional monitoring
services:
  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
    ports:
      - "9090:9090"
    
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
```
