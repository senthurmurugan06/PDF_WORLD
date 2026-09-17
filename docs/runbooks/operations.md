# PDFWorld Operations Runbooks

## Restart API
```bash
docker compose restart api
# Verify: curl -s http://localhost:8000/api/health/live/ | jq .status
```

## Restart Celery Workers
```bash
docker compose restart celery-worker
# Verify: curl -s http://localhost:8000/api/admin/workers/ | jq .worker_count
```

## Restart Redis
```bash
docker compose restart redis
# Verify: docker compose exec redis redis-cli ping
```
WARNING: Restarting Redis will lose all in-memory queue data. Jobs in queue will need to be reprocessed.

## Restart LibreOffice
```bash
docker compose restart libreoffice
# Verify: curl -s http://localhost:8000/api/health/deep/ | jq .checks.libreoffice
```

## Clear Stuck Jobs
```bash
# Via admin API
curl -X POST http://localhost:8000/api/admin/jobs/{job_id}/cancel/ \
  -H "Authorization: Bearer {admin_token}"
```
WARNING: Only cancel jobs that are confirmed stuck. Check job age and status first.

## Inspect Failed Conversions
```bash
# List failed jobs
curl http://localhost:8000/api/admin/jobs/?status=FAILED \
  -H "Authorization: Bearer {admin_token}" | jq '.results[] | {id, error_code, original_filename}'

# Get job details
curl http://localhost:8000/api/admin/jobs/{job_id}/ \
  -H "Authorization: Bearer {admin_token}" | jq .
```

## Inspect Failed Webhooks
```bash
curl http://localhost:8000/api/billing/admin/webhook-events/?status=failed \
  -H "Authorization: Bearer {admin_token}" | jq .
```

## Inspect Storage
```bash
# Check disk usage
df -h /
# Check temp files
docker compose exec api du -sh /tmp/pdfworld_* 2>/dev/null || echo "No temp files"
```

## Inspect Queue
```bash
curl http://localhost:8000/api/admin/queues/ \
  -H "Authorization: Bearer {admin_token}" | jq .
```
