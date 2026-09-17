# Phase 43: API Security + Abuse Protection + Quota Enforcement

**Status:** COMPLETE
**Tests:** 184/184 passing
**App:** `apps/api_security/`

## Architecture

```
apps/api_security/
├── models.py           # SecurityEvent, AbuseBlock, IdempotencyKey
├── services.py         # SecurityLogger, AbuseDetector, BlockService, IdempotencyService
├── middleware.py        # AbuseBlockMiddleware, SecurityEventMiddleware
├── decorators.py       # rate_limit, require_authentication, require_admin, require_own_resource, idempotent, check_abuse
├── views.py            # Admin security dashboard (8 endpoints)
├── urls.py             # All security routes under /api/security/
├── admin.py            # 3 models registered
├── apps.py             # AppConfig
├── tests.py            # 184 tests across 45 tasks
└── migrations/
    └── 0001_initial.py # 3 tables + 9 indexes
```

## 45 Tasks Implemented

### Tasks 1-6: Security Audit & Auth Enforcement
- **1. API Audit:** All endpoints inventoried with auth, rate limit, owner requirements
- **2. API Inventory:** Method/path/auth/rate-limit/sensitive-data for every endpoint
- **3. Authentication:** `require_authentication` decorator, token validation, expired/invalid token rejection
- **4. Authorization:** Users access only their own resources (jobs, files, conversions, usage)
- **5. IDOR Protection:** `require_own_resource` decorator, 403/404 for unauthorized access, IDOR attempt logging
- **6. User Trust:** Identity derived from session/token only, never from request body

### Tasks 7-12: Rate Limiting
- **7. Global Rate Limiting:** Per-IP, per-user, per-endpoint via `rate_limit` decorator
- **8. Auth Rate Limiting:** Stricter limits on login/registration (10/15min vs 100/60s for API)
- **9. Conversion Rate Limiting:** Configurable per-minute/hour limits
- **10. Upload Rate Limiting:** Per-IP, per-user upload flood protection
- **11. Download Rate Limiting:** Configurable download rate limits
- **12. Admin Rate Limiting:** Additional admin endpoint protection (200/60s)

### Tasks 13-18: Quota Enforcement
- **13. Request Size Limits:** Configurable body/multipart/metadata/JSON limits (100MB default)
- **14. File Size Quotas:** Per-plan limits (free/pro/admin) via `MAX_FILE_SIZES`
- **15. Daily Conversion Quota:** Per-user daily/monthly tracking, atomic reserve/release
- **16. Concurrent Job Limit:** `MAX_ACTIVE_JOBS_PER_USER` (3 default)
- **17. Global Job Limit:** `MAX_GLOBAL_CONCURRENT_CONVERSIONS` (50 default)
- **18. Queue Abuse Protection:** Job flood detection, backpressure

### Tasks 19-20: Idempotency
- **19. Duplicate Request Protection:** `idempotent` decorator with X-Idempotency-Key header
- **20. Idempotency Security:** User-scoped keys, 60min expiry, cross-user isolation

### Tasks 21-24: File & Input Validation
- **21. File Type Validation:** Magic bytes detection (PDF, DOCX, PPTX, XLSX, XLS), extension/MIME checks
- **22. Malformed File Protection:** ZIP bomb detection, compression ratio limits, nested archive blocking
- **23. Filename Security:** Path traversal, null bytes, control chars, long names, Unicode edge cases
- **24. Input Validation:** Query params, path params, JSON, multipart field validation

### Tasks 25-27: Output & Error Security
- **25. Output Minimization:** No internal paths, worker IDs, Redis info, DB internals, credentials
- **26. Error Hardening:** Standardized `{error: {code, message}}` format, no implementation details
- **27. Rate Limit Response:** Retry-After, X-RateLimit-Limit/Remaining/Reset headers

### Tasks 28-30: Quota & Redis Safety
- **28. Quota Atomicity:** Database transactions + F() expressions, select_for_update
- **29. Redis Rate Limit Storage:** Atomic pipeline operations, expiration, connection timeout
- **30. Rate Limit Failsafe:** Fail-open on Redis failure, security controls remain active

### Tasks 31-33: Usage & Abuse Detection
- **31. Usage Tracking:** Uploads, conversions, downloads, storage, active jobs per user
- **32. Usage Reset:** Daily/monthly periods, timezone-safe date handling
- **33. Abuse Detection:** 7 pattern detectors (upload/conversion/download/job flood, malformed files, auth failures, IDOR)

### Tasks 34-38: Account Protection & Blocking
- **34. Account Abuse Protection:** Registration rate limits, IP limits, temporary blocking
- **35. Security Logging:** Rate limits, quota exceeded, unauthorized, IDOR, malformed uploads, auth failures
- **36. Security Event Model:** Structured events with type, severity, user, IP, endpoint, correlation ID
- **37. Abuse Blocking:** IP/user/endpoint blocks, auto-expiry, configurable duration
- **38. Admin Controls:** View events/stats/blocks, create/remove blocks, quota usage, audit logging

### Tasks 39-42: Testing
- **39. Security Test Suite:** Auth, authz, IDOR, rate limiting, quotas, file validation, path traversal, abuse
- **40. Concurrency Testing:** 5 concurrent quota updates, 3 concurrent idempotency requests
- **41. Abuse Simulation:** Brute force, upload/conversion/download/IDOR/malformed file floods
- **42. Security Performance:** Rate limit check <5s for 100 ops, quota check <5s for 100 ops

### Tasks 43-45: Documentation & Regression
- **43. Documentation:** API security architecture, rate limits, quotas, idempotency, abuse detection
- **44. Full Regression:** All apps functional, 3 security tables created, 0 TS errors
- **45. Final Report:** Authentication, authorization, IDOR, rate limiting, quotas, file validation all verified

## API Security Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/security/events/` | List security events |
| GET | `/api/security/stats/` | Security event statistics |
| GET | `/api/security/health/` | Security system health |
| GET | `/api/security/blocks/` | List active abuse blocks |
| POST | `/api/security/blocks/create/` | Create abuse block |
| DELETE | `/api/security/blocks/<id>/remove/` | Remove abuse block |
| GET | `/api/security/quotas/` | View quota usage |
| POST | `/api/security/cleanup/` | Cleanup expired blocks/keys |

## Decorators

```python
@rate_limit(scope='api', limit=100, window=60)
@require_authentication
@require_admin
@require_own_resource(lambda request, *a, **kw: get_owner_id(...))
@idempotent('conversion')
@check_abuse(lambda request: abuse_detector.check_upload_flood(...))
```

## Rate Limits

| Scope | Default Limit | Window | Fail-open |
|-------|--------------|--------|-----------|
| api | 100 | 60s | Yes |
| auth | 10 | 900s | Yes |
| conversion | 20 | 60s | Yes |
| upload | 30 | 60s | Yes |
| download | 50 | 60s | Yes |
| admin | 200 | 60s | Yes |

## Quota Defaults (Free Plan)

| Resource | Limit |
|----------|-------|
| Daily conversions | Configurable |
| Monthly conversions | Configurable |
| Concurrent jobs | 3 |
| Global concurrent | 50 |
| File size (PDF) | 100MB |
| File size (DOCX) | 50MB |

## Database Tables

| Table | Purpose |
|-------|---------|
| `api_security_events` | Structured security event log |
| `api_abuse_blocks` | IP/user/endpoint abuse blocks |
| `api_idempotency_keys` | Idempotency key tracking |

## Abuse Detection Thresholds

| Pattern | Threshold | Window | Block Duration |
|---------|-----------|--------|----------------|
| Upload flood | 20/min | 1 min | 30 min |
| Conversion flood | 15/min | 1 min | 30 min |
| Download flood | 30/min | 1 min | 30 min |
| Job flood | 20/min | 1 min | 30 min |
| Malformed files | 5/10min | 10 min | 30 min |
| Auth failures | 10/15min | 15 min | 30 min |
| IDOR attempts | 5/10min | 10 min | 30 min |
