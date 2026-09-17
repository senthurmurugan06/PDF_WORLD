# API Migration Guide: Unversioned `/api/` to `/api/v1/`

## Versioning Scheme

PDFWorld uses **URL-based versioning**:

```
/api/v1/endpoint/    ← Versioned (recommended)
/api/endpoint/       ← Legacy (still supported, defaults to v1)
```

All new API calls should use the versioned format.

## Detecting Version from Response Headers

Every API response includes version information headers:

| Header | Example | Description |
|--------|---------|-------------|
| `X-API-Version` | `v1` | Version used for this request |
| `X-API-Supported-Versions` | `v1` | Comma-separated list of available versions |

### Reading Headers in JavaScript

```typescript
const response = await fetch('/api/v1/convert', { method: 'POST', body: formData });

const apiVersion = response.headers.get('X-API-Version');           // 'v1'
const supportedVersions = response.headers.get('X-API-Supported-Versions'); // 'v1'
```

## Deprecation Response Headers

When an endpoint or version is deprecated, additional headers appear:

| Header | Example | Description |
|--------|---------|-------------|
| `Deprecation` | `true` | Endpoint/version is deprecated |
| `Sunset` | `Thu, 01 Jan 2027 00:00:00 GMT` | Date when version will be removed |
| `X-Deprecated-Since` | `2026-06-01T00:00:00Z` | ISO 8601 deprecation date |
| `X-Deprecation-Message` | `Use /api/v1/new-endpoint/ instead` | Migration instruction |
| `X-Migration-Guide` | `https://docs.pdfworld.com/migration/v2` | Full migration docs URL |

### Handling Deprecation in Code

```typescript
async function apiRequest(url: string, options?: RequestInit) {
  const response = await fetch(url, options);

  if (response.headers.get('Deprecation') === 'true') {
    const message = response.headers.get('X-Deprecation-Message');
    const guide = response.headers.get('X-Migration-Guide');
    console.warn(`⚠️ Deprecated: ${message}`);
    if (guide) console.warn(`   Migration guide: ${guide}`);
  }

  const sunset = response.headers.get('Sunset');
  if (sunset) {
    const sunsetDate = new Date(sunset);
    const daysUntil = Math.ceil((sunsetDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysUntil <= 30) {
      console.warn(`⚠️ This API version will be removed in ${daysUntil} days`);
    }
  }

  return response;
}
```

## Migration Steps

### Step 1: Audit Current API Calls

Search your codebase for unversioned `/api/` paths:

```bash
grep -rn "/api/" src/ --include="*.ts" --include="*.tsx" --include="*.js"
```

### Step 2: Update Base URL Configuration

**Before:**
```typescript
const API_BASE = 'http://localhost:8080';
// Calls: ${API_BASE}/api/convert
```

**After:**
```typescript
const API_BASE = 'http://localhost:8080';
const API_VERSION = 'v1';
// Calls: ${API_BASE}/api/${API_VERSION}/convert
```

### Step 3: Update API Client (TypeScript Example)

```typescript
class ApiClient {
  private baseUrl: string;
  private version: string;

  constructor(baseUrl: string, version: string = 'v1') {
    this.baseUrl = baseUrl;
    this.version = version;
  }

  private url(endpoint: string): string {
    return `${this.baseUrl}/api/${this.version}${endpoint}`;
  }

  async get<T>(endpoint: string): Promise<T> {
    const response = await fetch(this.url(endpoint));
    this.checkDeprecation(response);
    return response.json();
  }

  async post<T>(endpoint: string, body?: unknown): Promise<T> {
    const response = await fetch(this.url(endpoint), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    this.checkDeprecation(response);
    return response.json();
  }

  private checkDeprecation(response: Response): void {
    if (response.headers.get('Deprecation') === 'true') {
      const message = response.headers.get('X-Deprecation-Message');
      console.warn(`API Deprecation Warning: ${message}`);
    }
  }
}

// Usage
const api = new ApiClient('http://localhost:8080', 'v1');
const result = await api.get('/convert');
```

### Step 4: Update fetch Calls

**Before:**
```typescript
const response = await fetch('/api/convert', {
  method: 'POST',
  body: formData,
});
```

**After:**
```typescript
const response = await fetch('/api/v1/convert', {
  method: 'POST',
  body: formData,
});
```

### Step 5: Handle Sunset Responses (410 Gone)

```typescript
async function apiCall(url: string, options?: RequestInit) {
  const response = await fetch(url, options);

  if (response.status === 410) {
    const error = await response.json();
    throw new Error(
      `API Version Retired: ${error.error.message}. ` +
      `Please upgrade to a supported version.`
    );
  }

  return response;
}
```

## Timeline

| Date | Event |
|------|-------|
| 2026-01-01 | v1 released (CURRENT) |
| TBD | v1 deprecated (when v2 releases) |
| v1 deprecated + 6 months | v1 sunset (returns 410) |

**Current status:** v1 is CURRENT. No deprecated endpoints exist yet.

## Frontend Files Requiring Updates

The following files contain `/api/` paths and should be updated to use versioned routes:

### High Priority (Direct API Client)

| File | Endpoints |
|------|-----------|
| `src/dashboard/Services/api.ts` | `/api/dashboard/*`, `/api/admin/*` |
| `src/dashboard/Services/dashboardApi.ts` | `/api/dashboard/*` |
| `src/lib/conversionPipeline/ConversionPipeline.ts` | `/api/health`, `/api/convert` |
| `src/lib/conversionPipeline/LibreOfficeServer.ts` | `/api/health`, `/api/convert`, `/api/history` |
| `src/components/ErrorBoundary.tsx` | `/api/errors/report/` |

### Medium Priority (AI/Vector Services)

| File | Endpoints |
|------|-----------|
| `src/ai/models/LLMProviders.ts` | `/api/generate`, `/api/embeddings` |
| `src/ai/vectorstore/VectorStoreService.ts` | `/api/v1/collections/*` (already versioned) |
| `src/lib/engineFramework/LibreOfficeAdapter.ts` | `/api/v1/convert`, `/api/v1/metrics` (already versioned) |

### Low Priority (Test/Performance)

| File | Endpoints |
|------|-----------|
| `src/performance-testing/load/LoadTestRunner.ts` | `/api/health`, `/api/documents/upload`, `/api/convert`, `/api/ai/summarize` |
| `src/performance-testing/stress/StressTestRunner.ts` | `/api/health`, `/api/documents/upload`, `/api/convert`, `/api/ai/summarize` |
| `src/server/index.ts` | `/api/health`, `/api/convert` |

### Already Versioned (No Changes Needed)

| File | Endpoints |
|------|-----------|
| `src/ai/vectorstore/VectorStoreService.ts` | Uses `/api/v1/collections/*` |
| `src/lib/engineFramework/LibreOfficeAdapter.ts` | Uses `/api/v1/convert`, `/api/v1/metrics` |

## Recommended Migration Pattern

Create a centralized API configuration file:

```typescript
// src/config/api.ts
export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_URL || 'http://localhost:8080',
  version: 'v1',
  get endpoint() {
    return `${this.baseUrl}/api/${this.version}`;
  },
};

// Usage in any file
import { API_CONFIG } from '@/config/api';

const response = await fetch(`${API_CONFIG.endpoint}/convert`, {
  method: 'POST',
  body: formData,
});
```

This ensures all API calls are versioned from a single configuration point.
