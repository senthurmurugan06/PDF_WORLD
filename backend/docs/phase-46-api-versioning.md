# Phase 46: API Versioning + Backward Compatibility + Deprecation Management

## Architecture Overview

PDFWorld implements URL-based API versioning at `/api/v1/` with full backward compatibility for legacy unversioned `/api/` routes. The versioning system provides:

- **Version detection** from URL path, `X-API-Version` header, or `api_version` query parameter
- **Deprecation management** with sunset timelines and migration guidance
- **Cross-version data transformation** via request/response compatibility helpers
- **Version metadata endpoints** for self-documenting API discovery

### Directory Structure

```
backend/apps/api_versions/
├── __init__.py          # App initialization
├── apps.py              # Django app config
├── versioning.py        # APIVersion registry, VersionStatus enum, version parsing
├── middleware.py         # APIVersionMiddleware for header injection
├── deprecation.py       # DeprecationManager for endpoint deprecation tracking
├── compat.py            # RequestCompat / ResponseCompat transformation helpers
├── views.py             # Version metadata & deprecation info endpoints
├── urls.py              # URL routing for metadata endpoints
├── admin.py             # Django admin integration
└── tests.py             # Unit tests
```

## Version Registry

### APIVersion Model

```python
@dataclass
class APIVersion:
    version: str                          # e.g., 'v1', 'v2'
    status: VersionStatus                 # CURRENT, SUPPORTED, DEPRECATED, SUNSET
    released_at: Optional[datetime]       # When version was released
    deprecated_at: Optional[datetime]     # When version was deprecated
    sunset_at: Optional[datetime]         # When version will be removed
    description: str                      # Human-readable description
    changelog_url: str                    # Link to changelog
```

### VersionStatus Enum

| Status | Description | Available | Response Headers |
|--------|-------------|-----------|------------------|
| `CURRENT` | Active, recommended version | Yes | None (default) |
| `SUPPORTED` | Active, not latest | Yes | None |
| `DEPRECATED` | Will be removed | Yes | `Deprecation: true`, `Sunset`, `X-Deprecated-Since` |
| `SUNSET` | Removed, returns 410 | No | N/A (returns error) |

### Global Registry

```python
from apps.api_versions.versioning import version_registry

# Current default: v1 (released 2026-01-01)
version_registry.get_current_version()      # APIVersion(v1, CURRENT)
version_registry.get_supported_versions()   # [APIVersion(v1, CURRENT)]
version_registry.get_version_metadata()     # Full metadata dict
```

## Middleware: APIVersionMiddleware

### Version Detection Priority

1. **URL path**: `/api/v1/auth/me/` → extracts `v1`
2. **X-API-Version header**: `X-API-Version: v1`
3. **Query parameter**: `?api_version=v1`
4. **Default**: `v1` (current version)

### Request Processing

```python
# Attached to request object:
request.api_version      # str: 'v1'
request.api_version_obj  # APIVersion instance
```

### Response Headers Added

| Header | Value | Condition |
|--------|-------|-----------|
| `X-API-Version` | `v1` | Always |
| `X-API-Supported-Versions` | `v1` | Always |
| `Deprecation` | `true` | Version is deprecated |
| `Sunset` | RFC 7231 date | Version has sunset date |
| `X-Deprecated-Since` | ISO 8601 | Version has deprecated_at |
| `X-Deprecation-Message` | String | Endpoint has deprecation rule |
| `X-Migration-Guide` | URL | Endpoint has migration guide |

### Sunset Handling

When a sunset version is requested, middleware returns:
```json
{
    "error": {
        "code": "API_VERSION_SUNSET",
        "message": "API version v1 has been retired."
    }
}
```
HTTP Status: `410 Gone`

## DeprecationManager

### Registering Deprecated Endpoints

```python
from apps.api_versions.deprecation import deprecation_manager

deprecation_manager.register(
    path='/api/old-endpoint/',
    method='POST',
    deprecated_in='v1',
    removed_in='v2',
    message='Use /api/v1/new-endpoint/ instead',
    migration_guide='https://docs.pdfworld.com/migration/v2',
)
```

### Checking Deprecation Status

```python
deprecation_manager.is_deprecated('/api/old-endpoint/', 'POST')  # True
deprecation_manager.get_deprecation('/api/old-endpoint/', 'POST')  # EndpointDeprecation
deprecation_manager.get_all_deprecated()  # List[EndpointDeprecation]
deprecation_manager.get_deprecation_summary()  # Dict with count + endpoints
```

### EndpointDeprecation Headers

```python
dep.to_header_dict()
# {
#     'Deprecation': 'true',
#     'Sunset': 'Thu, 01 Jan 2027 00:00:00 GMT',
#     'X-Deprecation-Message': 'Use /api/v1/new-endpoint/ instead',
#     'X-Migration-Guide': 'https://docs.pdfworld.com/migration/v2'
# }
```

## RequestCompat / ResponseCompat Helpers

### RequestCompat

```python
from apps.api_versions.compat import RequestCompat

# Normalize data between versions
normalized = RequestCompat.normalize_request_data(
    data={'file': 'test.pdf'},
    from_version='v1',
    to_version='v2'
)

# Validate endpoint compatibility
is_compatible, msg = RequestCompat.validate_version_compatibility(
    path='/api/convert/',
    method='POST',
    version='v1'
)
```

### ResponseCompat

```python
from apps.api_versions.compat import ResponseCompat

# Transform response for target version
transformed = ResponseCompat.transform_response(
    data={'result': 'ok'},
    version='v1',
    endpoint='/api/convert/'
)

# Add version links
data = ResponseCompat.add_version_links({}, 'v1')
# {'_links': {'self': '', 'versions': '/api/versions/'}}

# Wrap response with metadata
wrapped = ResponseCompat.wrap_response({'result': 'ok'}, 'v1')
# {'data': {'result': 'ok'}, 'meta': {'api_version': 'v1'}}
```

## Version Metadata Endpoints

### GET /api/versions/

Returns all registered API versions and their metadata.

**Response:**
```json
{
    "current": "v1",
    "supported": ["v1"],
    "versions": {
        "v1": {
            "status": "current",
            "released_at": "2026-01-01T00:00:00+00:00",
            "deprecated_at": null,
            "sunset_at": null,
            "description": "Initial stable API version",
            "changelog_url": ""
        }
    }
}
```

### GET /api/versions/{version}/

Returns details for a specific version.

**Response (200):**
```json
{
    "version": "v1",
    "status": "current",
    "released_at": "2026-01-01T00:00:00+00:00",
    "deprecated_at": null,
    "sunset_at": null,
    "description": "Initial stable API version",
    "changelog_url": ""
}
```

**Response (404):**
```json
{
    "error": {
        "code": "VERSION_NOT_FOUND",
        "message": "API version v99 not found."
    }
}
```

### GET /api/deprecations/

Returns all deprecated endpoints (admin only).

**Response:**
```json
{
    "count": 2,
    "results": [
        {
            "path": "/api/old-upload/",
            "method": "POST",
            "deprecated_in": "v1",
            "removed_in": "v2",
            "message": "Use /api/v1/files/upload/ instead",
            "migration_guide": "https://docs.pdfworld.com/migration/files"
        }
    ]
}
```

### GET /api/deprecations/summary/

Returns deprecation summary (admin only).

**Response:**
```json
{
    "total_deprecated": 2,
    "endpoints": [...]
}
```

## Backward Compatibility

### Route Preservation

All existing unversioned `/api/` routes continue to work. New versioned routes at `/api/v1/` mirror them:

| Legacy Route | Versioned Route | Status |
|-------------|-----------------|--------|
| `/api/health/` | `/api/v1/health/` | Both active |
| `/api/convert/` | `/api/v1/convert/` | Both active |
| `/api/documents/upload/` | `/api/v1/documents/upload/` | Both active |
| `/api/dashboard/*` | `/api/v1/dashboard/*` | Both active |

### Version Fallback

Requests to `/api/` (no version) default to `v1` via `get_client_version()`.

## Error Response Format

All errors follow consistent format across versions:

```json
{
    "error": {
        "code": "ERROR_CODE",
        "message": "Human-readable description"
    }
}
```

Standard error codes:
- `API_VERSION_SUNSET` (410) - Version retired
- `VERSION_NOT_FOUND` (404) - Unknown version
- `VALIDATION_ERROR` (400) - Request validation failed
- `PERMISSION_DENIED` (403) - Insufficient permissions
- `NOT_FOUND` (404) - Resource not found

## Monitoring

### Version Usage Tracking

Middleware logs deprecated endpoint usage:

```python
logger.warning('DEPRECATED_API_USAGE', extra={
    'version': 'v1',
    'path': '/api/old-endpoint/',
    'method': 'POST',
    'user_id': 123,
})
```

### Deprecated Endpoint Hit Counts

Query `DeprecationManager.get_deprecation_summary()` for aggregate counts. Extend with database-backed tracking for production metrics.

## Configuration

### Django Settings

```python
INSTALLED_APPS = [
    ...
    'apps.api_versions',
]

MIDDLEWARE = [
    ...
    'apps.api_versions.middleware.APIVersionMiddleware',
]
```

### URL Configuration

```python
# urls.py
urlpatterns = [
    path('api/', include('apps.api_versions.urls')),  # Metadata endpoints
    path('api/v1/', include('apps.conversions.urls')), # Versioned routes
    path('api/', include('apps.conversions.urls')),     # Legacy routes
    ...
]
```
