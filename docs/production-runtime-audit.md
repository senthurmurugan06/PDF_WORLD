# PDFWorld Production Runtime Audit

**Date:** 2026-08-17
**Phase:** 32.1

---

## Executive Summary

PDFWorld has a partially implemented production infrastructure. Docker Compose exists with 9 services, but critical gaps remain in worker isolation, authentication, and configuration management. The application has **3 CRITICAL** and **4 HIGH** production blockers that must be addressed before deployment.

---

## Component Audit

| Component | Current Runtime | Docker Requirement | Current Status | Production Risk | Recommended Action |
|-----------|----------------|-------------------|----------------|-----------------|-------------------|
| **Node.js Runtime** | Node 20 Alpine | Containerized | ✅ Implemented | LOW | No change |
| **Vite Build** | Development only | Not needed in prod | ✅ Correct | LOW | No change |
| **API Entry Point** | `dist/server.js` | Containerized | ⚠️ Missing source | HIGH | Create server entry |
| **Worker Entry Point** | `dist/worker.js` | Containerized | ❌ Does not exist | CRITICAL | Create worker entry |
| **LibreOffice Startup** | Vite plugin (dev) | Container service | ✅ Separate service | LOW | No change |
| **LibreOfficeServer** | Node.js HTTP server | Python FastAPI | ✅ Two implementations | MEDIUM | Consolidate |
| **Worker Pool** | TypeScript in-memory | Not containerized | ⚠️ Not connected | HIGH | Connect to queue |
| **Job Queue** | In-memory Map | Redis-backed | ❌ Not implemented | CRITICAL | Implement Redis queue |
| **Redis** | Not used | Required | ⚠️ Config only | HIGH | Verify connection |
| **PostgreSQL** | Not used | Required | ⚠️ Config only | HIGH | Verify connection |
| **File Storage** | Local filesystem | S3-compatible | ⚠️ Local only | MEDIUM | Add S3 adapter |
| **Temporary Directories** | Platform-specific | Container volumes | ⚠️ Hardcoded paths | MEDIUM | Use env vars |
| **Environment Variables** | Mixed | All from env | ⚠️ Partial | MEDIUM | Audit all vars |
| **Ports** | 8181 (dev) | 8000 (prod) | ✅ Configurable | LOW | No change |
| **Health Endpoints** | Implemented | Implemented | ✅ Working | LOW | No change |
| **Logging** | Console only | Structured | ⚠️ Not structured | MEDIUM | Add JSON logging |
| **Error Handling** | Basic | Comprehensive | ⚠️ Partial | MEDIUM | Enhance |
| **Conversion Timeout** | 120s | Configurable | ✅ Configurable | LOW | No change |
| **Cleanup** | On startup | On every conversion | ⚠️ Startup only | MEDIUM | Add per-conversion |
| **Concurrency Config** | 3 (default) | Configurable | ✅ Configurable | LOW | No change |
| **Authentication** | None | Required | ❌ Not implemented | CRITICAL | Implement JWT |
| **Rate Limiting** | In-memory | Redis-backed | ⚠️ In-memory only | HIGH | Use Redis-backed |

---

## Current Server Entry Points

### API Server
- **Source:** `src/lib/conversionPipeline/LibreOfficeServer.ts`
- **Built output:** `dist/server.js` (referenced in Dockerfile.backend)
- **Port:** 3000 (configurable via `PORT` env var)
- **Health:** `GET /api/health`

### Worker Process
- **Source:** Does not exist as standalone file
- **Built output:** `dist/worker.js` (referenced in docker-compose.yml)
- **Status:** ❌ **MISSING** — docker-compose references non-existent file

### LibreOffice Service
- **Source:** `server/libreoffice-service/app.py` (Python FastAPI)
- **Port:** 8000
- **Health:** `GET /api/v1/health`

---

## LibreOffice Process Lifecycle

### Current Implementation
1. **Development:** Vite plugin spawns LibreOfficeServer.ts as child process
2. **Production (Docker):** Python FastAPI service runs LibreOffice headlessly
3. **Isolation:** Each conversion gets unique `conv-{hex}` directory
4. **Cleanup:** Stale directories cleaned on startup (>1hr old)

### Process Isolation Status
| Requirement | Status |
|-------------|--------|
| Unique conversion ID | ✅ `randomBytes(16).toString('hex')` |
| Unique temp directory | ✅ `conv-{conversionId}` |
| Unique LibreOffice profile | ❌ Shared profile |
| Isolated input | ✅ Per-directory |
| Isolated output | ✅ Per-directory |
| Process lifecycle | ⚠️ No SIGKILL escalation |
| Cleanup on success | ✅ `fs.rmSync()` |
| Cleanup on failure | ✅ `fs.rmSync()` |
| Cleanup on timeout | ❌ Process killed, cleanup skipped |
| Cleanup on crash | ⚠️ Only on next startup |

---

## Platform-Specific Assumptions

### LibreOffice Binary Paths
```typescript
// Detected in TWO separate files (duplicate code):
- src/lib/conversionPipeline/LibreOfficeServer.ts
- src/lib/engineAdapters/LibreOfficeHeadless/config.ts

// macOS:
/Applications/LibreOffice.app/Contents/MacOS/soffice

// Windows:
C:\Program Files\LibreOffice\program\soffice.exe

// Linux:
/usr/bin/libreoffice
```

### Temporary Directories
| Location | Used By | Platform Assumption |
|----------|---------|---------------------|
| `os.tmpdir()/pdfworld-lo` | LibreOfficeServer | macOS/Linux |
| `/tmp/pdfworld-lo-conversion` | LibreOfficeHeadless | Linux only |
| `/tmp/pdfworld/libreoffice` | Python service | Linux only |

### localhost Assumptions
| Service | Default URL | Env Var |
|---------|-------------|---------|
| LibreOffice | `http://localhost:8181` | `VITE_LIBREOFFICE_SERVER_URL` |
| Redis | `redis://localhost:6379` | `REDIS_URL` |
| PostgreSQL | `postgresql://localhost:5432` | `DATABASE_URL` |

---

## Security Findings

### Critical
1. **No authentication** on any endpoint
2. **CORS `*`** on LibreOffice dev server
3. **No request body size limits** on conversion endpoint

### High
1. **Admin endpoints unauthenticated** (`/api/admin/*`)
2. **WebSocket unauthenticated** (`/ws/dashboard`)
3. **In-memory rate limiter** not shared across replicas
4. **`.env.production` committed** with placeholder secrets

### Medium
1. **CSP allows `'unsafe-inline'` and `'unsafe-eval'`**
2. **No CSRF protection**
3. **Password hashing algorithm not specified**

---

## PRODUCTION CONTAINER BLOCKERS

### CRITICAL

| ID | Blocker | Impact | Resolution |
|----|---------|--------|------------|
| C1 | **`dist/worker.js` does not exist** | Worker containers fail to start | Create worker entry point |
| C2 | **No authentication implemented** | All endpoints publicly accessible | Implement JWT auth |
| C3 | **No job queue implemented** | Cannot distribute work to workers | Implement Redis-backed queue |

### HIGH

| ID | Blocker | Impact | Resolution |
|----|---------|--------|------------|
| H1 | **Worker pool not connected to queue** | Workers cannot receive jobs | Connect WorkerPoolManager to Redis |
| H2 | **Rate limiter is in-memory** | Limits not shared across replicas | Use Redis-backed rate limiting |
| H3 | **No database migrations** | Schema changes require manual SQL | Add migration tooling |
| H4 | **In-memory job storage** | Job state lost on restart | Use Redis/PostgreSQL storage |

### MEDIUM

| ID | Blocker | Impact | Resolution |
|----|---------|--------|------------|
| M1 | **Duplicate LibreOffice path detection** | Code duplication | Consolidate to shared module |
| M2 | **Hardcoded temp paths** | Platform-specific failures | Use env vars |
| M3 | **No structured logging** | Difficult to aggregate logs | Add JSON logging |
| M4 | **In-memory conversion history** | History lost on restart | Use Redis/PostgreSQL |

### LOW

| ID | Blocker | Impact | Resolution |
|----|---------|--------|------------|
| L1 | **No graceful shutdown** | Requests dropped on restart | Add SIGTERM handling |
| L2 | **No request timeout** | Slow requests block resources | Add HTTP timeout |
| L3 | **CSP allows unsafe-inline/eval** | XSS vulnerability | Remove unsafe directives |

---

## Docker Architecture

### Current Services (docker-compose.yml)

| Service | Image | Replicas | CPU | Memory | Status |
|---------|-------|----------|-----|--------|--------|
| frontend | Dockerfile.frontend | 2 | 0.5 | 256M | ✅ Ready |
| nginx | nginx:alpine | 1 | - | - | ✅ Ready |
| api | Dockerfile.backend | 2 | 1.0 | 512M | ⚠️ Missing entry |
| worker | Dockerfile.backend | 3 | 2.0 | 2G | ❌ Missing entry |
| libreoffice | Dockerfile.libreoffice | 2 | 2.0 | 4G | ✅ Ready |
| redis | redis:7-alpine | 1 | - | - | ✅ Ready |
| postgres | postgres:16-alpine | 1 | - | - | ✅ Ready |
| prometheus | prom/prometheus | 1 | - | - | ✅ Ready |
| grafana | grafana/grafana | 1 | - | - | ✅ Ready |
| loki | grafana/loki | 1 | - | - | ✅ Ready |

### Required New Files

```
docker/
├── api/
│   └── Dockerfile          # API server
├── worker/
│   └── Dockerfile          # Conversion worker
└── libreoffice/
    └── Dockerfile          # LibreOffice service

src/
├── server/
│   └── index.ts            # API server entry point
└── worker/
    └── index.ts            # Worker entry point

docker-compose.production.yml
.env.example
.dockerignore
```

---

## Recommendations

### Immediate (Before Docker Build)
1. Create `src/server/index.ts` — API server entry point
2. Create `src/worker/index.ts` — Worker entry point
3. Create `.dockerignore` — Exclude unnecessary files
4. Create `docker-compose.production.yml` — Production config

### Short-term (Phase 32)
1. Implement Redis-backed job queue
2. Connect WorkerPoolManager to Redis queue
3. Add JWT authentication middleware
4. Add request body size limits
5. Consolidate duplicate LibreOffice path detection

### Medium-term (Phase 33+)
1. Add database migration tooling
2. Implement Redis-backed rate limiting
3. Add structured JSON logging
4. Implement graceful shutdown
5. Add S3 file storage adapter
