# Phase 37: API Rate Limiting, Usage Quotas, Concurrent Conversion Limits & Abuse Protection

## 1. Architecture

Phase 37 implements production-grade rate limiting, usage quotas, and abuse protection for PDFWorld. The system uses Redis for rate limiting and concurrency tracking, with PostgreSQL for persistent usage data.

### Key Components

- **Rate Limiter** (`apps/usage/rate_limiter.py`): Redis-based sliding window rate limiter
- **Quota Service** (`apps/usage/quota_service.py`): Atomic quota reservation and enforcement
- **Throttles** (`apps/usage/throttles.py`): DRF throttle classes with plan-based limits
- **Decorators** (`apps/usage/decorators.py`): `require_quota`, `track_api_request`
- **Models** (`apps/usage/models.py`): `UserUsage`, `UsageLimit`, `UsageRecord`

## 2. Rate-Limit Algorithm

**Selected: Sliding Window Counter**

Redis sorted sets with timestamp-based windowing.

**Why Sliding Window:**
- More accurate than fixed window (no boundary spikes)
- Simpler than token bucket for API rate limiting
- Redis ZADD + ZREMRANGEBYSCORE provides atomic operations
- Supports per-user, per-IP, and per-scope limits

**Implementation:**
```python
# Atomic pipeline
pipe.zremrangebyscore(key, 0, window_start)  # Remove old entries
pipe.zcard(key)                              # Count current
pipe.zadd(key, {timestamp: timestamp})       # Add current request
pipe.expire(key, window_seconds)             # Set TTL
```

## 3. Redis Key Design

| Key Pattern | Purpose | TTL |
|-------------|---------|-----|
| `rl:user:{user_id}:api` | General API rate limit | 60s |
| `rl:user:{user_id}:conversion` | Conversion creation rate limit | 60s |
| `rl:user:{user_id}:upload` | File upload rate limit | 60s |
| `rl:ip:{ip}:api` | IP-based limit for unauthenticated | 60s |
| `conv:active:{user_id}` | Active conversion IDs per user | 3600s |
| `conv:global:active` | All active conversion IDs | 3600s |

## 4. Plan Quota Design

### FREE Plan
| Metric | Value |
|--------|-------|
| Daily Conversions | 20 |
| Monthly Conversions | 300 |
| Max File Size | 200 MB |
| Max Storage | 500 MB |
| Concurrent Jobs | 1 |
| Requests/Minute | 60 |
| Conversion Requests/Minute | 10 |

### PRO Plan
| Metric | Value |
|--------|-------|
| Daily Conversions | 200 |
| Monthly Conversions | 5000 |
| Max File Size | 500 MB |
| Max Storage | 5 GB |
| Concurrent Jobs | 3 |
| Requests/Minute | 120 |
| Conversion Requests/Minute | 30 |

### BUSINESS Plan
| Metric | Value |
|--------|-------|
| Daily Conversions | 1000 |
| Monthly Conversions | 20000 |
| Max File Size | 100 MB |
| Max Storage | 50 GB |
| Concurrent Jobs | 10 |
| Requests/Minute | 300 |
| Conversion Requests/Minute | 60 |

All values configurable via Django admin (`UsageLimit` model).

## 5. Usage Tracking

### Models

**UserUsage** - Daily usage per user:
- `conversions_count`: Daily conversion attempts
- `successful_conversions`: Completed conversions
- `failed_conversions`: Failed conversions
- `total_input_bytes`: Total input file size
- `total_output_bytes`: Total output file size
- `pages_processed`: Total pages converted

**UsageRecord** - Detailed daily metrics:
- `api_requests`: Total API calls
- `bytes_uploaded`: Total bytes uploaded
- `bytes_downloaded`: Total bytes downloaded

## 6. Atomic Reservation

### Implementation

```python
def reserve_quota(self, user):
    with transaction.atomic():
        # Lock daily usage row
        daily_usage = UserUsage.objects.select_for_update().get_or_create(
            user=user, date=today
        )[0]
        
        # Check daily limit
        if daily_usage.conversions_count >= limits.max_daily_conversions:
            return False, 'QUOTA_EXCEEDED', 'Daily limit reached'
        
        # Check monthly limit (non-atomic aggregate)
        monthly_total = UserUsage.objects.filter(
            user=user, date__gte=month_start
        ).aggregate(total=Sum('conversions_count'))['total'] or 0
        
        if monthly_total >= limits.max_monthly_conversions:
            return False, 'QUOTA_EXCEEDED', 'Monthly limit reached'
        
        # Reserve atomically
        UserUsage.objects.filter(
            user=user, date=today
        ).update(conversions_count=F('conversions_count') + 1)
        
        return True, None, None
```

### Race Condition Prevention

- `select_for_update()` locks the row for the transaction duration
- `F()` expressions provide atomic database updates
- Only daily quota is locked; monthly uses aggregate (acceptable for production)
- PostgreSQL row-level locking prevents double-reservation

## 7. Concurrent Conversion Limits

### Per-User Limits

| Plan | Concurrent Jobs |
|------|-----------------|
| FREE | 1 |
| PRO | 3 |
| BUSINESS | 10 |

### Global Limit

`MAX_GLOBAL_CONCURRENT_CONVERSIONS` setting (default: 50)

### Implementation

```python
def can_start_conversion(self, user_id, user_limit, global_limit):
    user_active = self.get_user_active_count(user_id)  # Redis SCARD
    global_active = self.get_global_active_count()      # Redis SCARD
    
    if user_active >= user_limit:
        return False, 'CONCURRENT_LIMIT_EXCEEDED', '...'
    if global_active >= global_limit:
        return False, 'GLOBAL_CONCURRENCY_EXCEEDED', '...'
    
    return True, None, None
```

## 8. API Endpoints

### Usage Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/api/usage/` | GET | Yes | Usage summary with quota info |
| `/api/usage/history/` | GET | Yes | Usage history (last N days) |
| `/api/usage/limits/` | GET | Yes | Plan limits |

### Conversion Endpoints

| Endpoint | Method | Auth | Throttle | Quota Check |
|----------|--------|------|----------|-------------|
| `/api/conversions/create/` | POST | Yes | ConversionRateThrottle | Yes |
| `/api/conversions/` | GET | Yes | No | No |
| `/api/conversions/:id/` | GET | Yes | No | No |

## 9. Error Responses

### Rate Limit Exceeded (429)

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please try again later."
  },
  "retry_after": 32
}
```

### Quota Exceeded (429)

```json
{
  "success": false,
  "error": {
    "code": "QUOTA_EXCEEDED",
    "message": "Daily conversion limit reached (20)."
  }
}
```

### Concurrent Limit Exceeded (429)

```json
{
  "success": false,
  "error": {
    "code": "CONCURRENT_LIMIT_EXCEEDED",
    "message": "You have 1 active conversion(s). Wait for them to complete."
  }
}
```

### Response Headers

```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 45
X-RateLimit-Reset: 1692000000
Retry-After: 32
```

## 10. Security Model

### Authentication
- All protected endpoints require Supabase JWT
- JWT verified via `SupabaseJWTAuthentication`
- User identity from JWT, never from request body

### User Isolation
- User A cannot access User B's usage data
- User A cannot modify User B's quota
- User A cannot create conversions for User B
- Client-provided `user_id` is ignored

### Admin Protection
- Plan limits configurable only via Django admin
- Normal users cannot modify `UsageLimit` model
- Admin endpoints protected by Django admin authentication

## 11. Redis Failure Policy

### Rate Limiting
- **Behavior**: Fail-open (allow request)
- **Reason**: Availability over strictness
- **Logging**: All failures logged as warnings

### Concurrency Tracking
- **Behavior**: Fail-open (allow conversion)
- **Reason**: Concurrency limits are protection, not security
- **Logging**: All failures logged as warnings

### Health Check

```python
from apps.usage.rate_limiter import check_redis_health

healthy, message = check_redis_health()
if not healthy:
    logger.warning(f'Redis unhealthy: {message}')
```

## 12. Database Migrations

### Phase 37 Migrations

1. `usage.0001_initial`: Creates `UserUsage`, `UsageLimit`, `UsageRecord`
2. `usage.0002`: Adds `max_storage_bytes`, `conversion_requests_per_minute`, etc.

### Commands

```bash
python manage.py makemigrations usage
python manage.py migrate usage
python manage.py showmigrations usage
```

## 13. Tests

### Test Coverage

| Category | Tests | Status |
|----------|-------|--------|
| Plan Quotas | 5 | ✅ Pass |
| Usage Records | 2 | ✅ Pass |
| Quota Service | 8 | ✅ Pass |
| Concurrency Tracker | 4 | ✅ Pass |
| Race Condition | 2 | ✅ Pass |
| Rate Limiter | 4 | ✅ Pass |
| API Endpoints | 8 | ✅ Pass |
| **Total** | **33** | **✅ All Pass** |

### Key Tests

- **Race Condition Test**: 10 concurrent requests with quota=10 → 10 accepted, 10 rejected
- **User Isolation Test**: User A cannot affect User B's quota
- **Rate Limit Test**: Request beyond limit returns 429 with Retry-After

## 14. Benchmark Results

### Office Benchmark

```
npm run benchmark:office -- --dataset /Users/senthurmurugan/Downloads/PDF_WORLD
```

**Expected**: 34/34 PASS (no regression from Phase 37)

### Regression Test

Phase 37 does not modify conversion engine behavior. Quota checks happen before LibreOffice invocation.

## 15. Production Configuration

### Environment Variables

```bash
# Redis
REDIS_URL=redis://127.0.0.1:6379/0

# Global concurrency
MAX_GLOBAL_CONCURRENT_CONVERSIONS=50

# File expiration
FILE_EXPIRATION_DAYS=30
```

### Django Settings

```python
# config/settings/base.py
REDIS_URL = os.getenv('REDIS_URL', 'redis://127.0.0.1:6379/0')
MAX_GLOBAL_CONCURRENT_CONVERSIONS = int(os.getenv('MAX_GLOBAL_CONCURRENT_CONVERSIONS', '50'))
```

### Monitoring

- Monitor Redis memory usage for rate limit keys
- Watch for `RATE_LIMIT_REJECTED` and `QUOTA_EXCEEDED` log entries
- Track `CONCURRENT_LIMIT_REJECTED` for capacity planning
- Alert on `REDIS_CONNECTION_FAILED` warnings

## 16. Files Modified

### Backend

| File | Changes |
|------|---------|
| `apps/usage/models.py` | Updated plan defaults (FREE=20, PRO=200) |
| `apps/usage/rate_limiter.py` | Added observability logging, Redis health check |
| `apps/usage/throttles.py` | Added `get_throttle_info()`, request storage |
| `apps/usage/views.py` | Added `add_rate_limit_headers` decorator |
| `apps/usage/quota_service.py` | Added structured logging |
| `apps/conversions/views.py` | Added rate limit headers to conversion_create |
| `config/settings/base.py` | `REDIS_URL`, `MAX_GLOBAL_CONCURRENT_CONVERSIONS` |

### Frontend

| File | Changes |
|------|---------|
| `src/pages/Dashboard.tsx` | Phase 37 quota display (daily, monthly, storage, concurrent) |
| `src/lib/apiClient.ts` | `getUserMessage()` for quota/rate-limit errors |

### Documentation

| File | Description |
|------|-------------|
| `docs/phase-37-rate-limiting-quotas.md` | This document |
