# PDFWorld Incident Response Guide

## Severity Levels

| Level | Description | Response Time | Example |
|-------|-------------|---------------|---------|
| P1 - Critical | Complete service outage | Immediate | API unreachable, database down |
| P2 - High | Major feature degraded | < 30 min | Conversions failing, Redis down |
| P3 - Medium | Minor degradation | < 2 hours | Slow responses, worker issues |
| P4 - Low | Cosmetic / non-urgent | Next business day | Log anomalies, non-critical alerts |

## Incident Response Procedures

### 1. API Outage
**Symptoms:** Health check fails, 5xx errors spike
**Investigation:**
1. Check `/api/health/deep/` for component status
2. Check Django logs for errors
3. Check database connectivity
4. Check Redis connectivity

**Resolution:**
1. Restart API: `docker compose restart api`
2. Check database: verify Supabase dashboard
3. Check Redis: `docker compose exec redis redis-cli ping`
4. If persistent: check `/api/admin/health/` for details

### 2. Database Outage
**Symptoms:** Database check unhealthy, connection errors
**Investigation:**
1. Check Supabase dashboard for status
2. Check connection pool usage
3. Check for slow queries

**Resolution:**
1. Verify Supabase project status
2. Check connection limits
3. If persistent: contact Supabase support

### 3. Redis Outage
**Symptoms:** Redis check unhealthy, queue processing stops
**Investigation:**
1. Check Redis container: `docker compose ps redis`
2. Check memory usage
3. Check connection count

**Resolution:**
1. Restart Redis: `docker compose restart redis`
2. Check Redis logs: `docker compose logs redis`
3. If persistent: check memory limits

### 4. Celery Worker Outage
**Symptoms:** No workers responding, jobs stuck in QUEUED
**Investigation:**
1. Check `/api/admin/workers/` for worker status
2. Check worker logs: `docker compose logs celery-worker`
3. Check Redis broker connectivity

**Resolution:**
1. Restart workers: `docker compose restart celery-worker`
2. Check for stuck tasks: `docker compose exec celery-worker celery -A config.celery inspect active`
3. Clear stuck tasks if needed

### 5. LibreOffice Outage
**Symptoms:** Conversions failing with LIBREOFFICE_UNAVAILABLE
**Investigation:**
1. Check LibreOffice health endpoint
2. Check LibreOffice container logs
3. Check temp directory space

**Resolution:**
1. Restart LibreOffice service
2. Clear temp directory: `docker compose exec api rm -rf /tmp/pdfworld_*`
3. Check disk space

### 6. Queue Overload
**Symptoms:** Queue depth > 100, slow processing
**Investigation:**
1. Check `/api/admin/queues/` for queue depths
2. Check worker count and utilization
3. Check conversion failure rate

**Resolution:**
1. Scale workers: increase `CELERY_WORKER_CONCURRENCY`
2. Implement backpressure (automatic via BackpressureController)
3. Monitor queue drain rate

### 7. Storage Exhaustion
**Symptoms:** Disk check shows > 85% usage
**Investigation:**
1. Check disk usage: `df -h`
2. Check temp files: `du -sh /tmp/pdfworld_*`
3. Check old job outputs

**Resolution:**
1. Clean temp files: `docker compose exec api find /tmp -name 'pdfworld_*' -mtime +1 -delete`
2. Run cleanup: trigger `cleanup_expired_jobs`
3. If persistent: increase storage

### 8. Conversion Failure Spike
**Symptoms:** Failure rate > 20% in last hour
**Investigation:**
1. Check `/api/admin/jobs/` for failure breakdown
2. Check error codes distribution
3. Check LibreOffice logs

**Resolution:**
1. Identify common error code
2. Check input file types causing failures
3. If LibreOffice issue: restart service

### 9. Security Incident
**Symptoms:** Spike in auth failures, IDOR attempts, rate limit hits
**Investigation:**
1. Check `/api/security/events/` for event types
2. Check active blocks: `/api/security/blocks/`
3. Review audit logs

**Resolution:**
1. Review blocked IPs/users
2. Check for ongoing attacks
3. If DDoS: enable additional rate limiting
4. Document incident in audit log

### 10. Billing/Webhook Outage
**Symptoms:** Payment failures, webhook processing errors
**Investigation:**
1. Check `/api/billing/admin/webhook-events/`
2. Check webhook processing logs
3. Verify Stripe dashboard for delivery status

**Resolution:**
1. Check webhook endpoint accessibility
2. Verify Stripe webhook configuration
3. Manually retry failed webhooks if needed

## Communication

### Internal (Slack/Email)
- P1: Immediate notification to all engineers
- P2: Notification to on-call engineer
- P3: Log to #incidents channel
- P4: Document in next standup

### External (Users)
- P1: Status page update within 15 min
- P2: Status page update within 1 hour
- P3: No external communication needed
- P4: No external communication needed

## Post-Incident

1. Create incident report within 24 hours
2. Identify root cause
3. Implement preventive measures
4. Update runbooks if needed
5. Schedule post-mortem for P1/P2 incidents
