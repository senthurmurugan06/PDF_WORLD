# Phase 45: Dashboard Design

## Dashboard Overview

PDFWorld monitoring dashboards are designed for Grafana or equivalent monitoring systems.
All metrics are exported via Prometheus format at `/api/metrics/`.

## Dashboard 1: System Overview

**Purpose:** At-a-glance system health
**Refresh:** 30 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| System Status | `/api/health/deep/` | Status indicator (green/yellow/red) |
| Uptime | `pdfworld_uptime_seconds` | Stat panel |
| Request Rate | `pdfworld_api_requests_total` | Time series (req/s) |
| Error Rate | `pdfworld_api_errors_total` | Time series (errors/min) |
| Active Workers | `pdfworld_celery_workers_active` | Gauge |
| Queue Depth | `pdfworld_queue_depth_*` | Time series per queue |

## Dashboard 2: API Performance

**Purpose:** API latency and throughput
**Refresh:** 30 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Request Duration P50/P95/P99 | `pdfworld_api_request_duration_ms` | Time series |
| Requests per Second | `pdfworld_api_requests_total` | Time series |
| Errors by Status Code | `pdfworld_api_errors_total` | Pie chart |
| Slow Requests (>1s) | `pdfworld_api_request_duration_ms` | Time series |
| Endpoint Latency Breakdown | `pdfworld_api_request_duration_ms` by endpoint | Heatmap |

## Dashboard 3: Conversions

**Purpose:** Conversion pipeline health
**Refresh:** 30 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Conversion Rate | `pdfworld_conversions_total` | Time series |
| Success Rate | `pdfworld_conversions_total` status=COMPLETED | Gauge (0-100%) |
| Conversion Latency P50/P95/P99 | `pdfworld_conversion_duration_ms` | Time series |
| Conversions by Format | `pdfworld_conversions_total` by job_type | Bar chart |
| Failed Conversions | `pdfworld_conversion_failures_total` | Time series |
| Quality Score Distribution | Job quality_score | Histogram |

## Dashboard 4: Workers & Queues

**Purpose:** Background processing health
**Refresh:** 15 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Active Workers | `pdfworld_celery_workers_active` | Gauge |
| Worker Heartbeat | Celery inspect ping | Status list |
| Queue Depths | `pdfworld_queue_depth_*` | Time series per queue |
| Stuck Jobs | Job status QUEUED > 10min | Table |
| Jobs by Status | Job status breakdown | Pie chart |
| Job Processing Time | Job conversion_time_ms | Histogram |

## Dashboard 5: Storage & Resources

**Purpose:** Infrastructure resource usage
**Refresh:** 60 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Disk Usage | `df -h` / health check | Gauge |
| Memory Usage | `pdfworld_process_memory_rss_bytes` | Time series |
| CPU Usage | `pdfworld_process_cpu_percent` | Time series |
| Redis Memory | Redis INFO memory | Time series |
| Redis Hit Rate | Redis INFO keyspace | Gauge |
| Temp Directory Usage | `/tmp/pdfworld_*` size | Stat |

## Dashboard 6: Security

**Purpose:** Security event monitoring
**Refresh:** 60 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Security Events | SecurityEvent count | Time series |
| Auth Failures | SecurityEvent.AUTH_FAILURE | Time series |
| Rate Limit Hits | SecurityEvent.RATE_LIMIT | Time series |
| Active Blocks | AbuseBlock active count | Stat |
| IDOR Attempts | SecurityEvent.IDOR_ATTEMPT | Time series |
| Blocked IPs | AbuseBlock by IP | Table |

## Dashboard 7: Billing

**Purpose:** Billing system health
**Refresh:** 60 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Active Subscriptions | Subscription status=active | Gauge |
| Subscription Breakdown | Subscription by status | Pie chart |
| Webhook Success Rate | WebhookEvent processed/total | Gauge |
| Failed Webhooks | WebhookEvent status=failed | Time series |
| Payment Failures | BillingAuditLog action=payment_failed | Time series |

## Dashboard 8: Alerts

**Purpose:** Alert history and status
**Refresh:** 60 seconds

### Panels
| Panel | Metric Source | Visualization |
|-------|--------------|---------------|
| Active Alerts | AlertRecord resolved=false | Table |
| Alerts by Severity | AlertRecord by severity | Pie chart |
| Alert History | AlertRecord over time | Time series |
| Recovery Notifications | AlertRecord resolved=true | Time series |

## Prometheus Scrape Configuration

```yaml
scrape_configs:
  - job_name: 'pdfworld'
    scrape_interval: 15s
    static_configs:
      - targets: ['api:8000']
    metrics_path: '/api/metrics/'
```

## Alert Rules (Prometheus)

```yaml
groups:
  - name: pdfworld
    rules:
      - alert: APIHighErrorRate
        expr: rate(pdfworld_api_errors_total[5m]) > 0.05
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High API error rate"
          
      - alert: NoCeleryWorkers
        expr: pdfworld_celery_workers_active == 0
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "No Celery workers available"
          
      - alert: QueueOverload
        expr: pdfworld_queue_depth_default > 100
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Queue depth exceeds 100"
          
      - alert: HighConversionFailureRate
        expr: rate(pdfworld_conversion_failures_total[10m]) / rate(pdfworld_conversions_total[10m]) > 0.2
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Conversion failure rate > 20%"
          
      - alert: HighMemoryUsage
        expr: pdfworld_process_memory_rss_bytes > 1073741824
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Process memory > 1GB"
```
