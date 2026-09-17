# Phase 40 — Security Hardening

## Overview
Comprehensive security hardening of the PDFWorld backend API, covering credential management, infrastructure hardening, middleware protections, file validation, and logging security.

## Security Audit Findings

### Critical (Fixed)
| Finding | Fix |
|---------|-----|
| Hardcoded SECRET_KEY in settings | `DJANGO_SECRET_KEY` env var required; `ImproperlyConfigured` raised if missing |
| `.env` files committed to git | `.gitignore` updated; `.env.example` cleaned of real credentials |
| Redis exposed on host port 6379 | Redis port removed from host; backend-only network |
| Celery Flower without auth | Basic auth added; not exposed to host |
| Sentry leaking PII | `send_default_pii=False` enforced |
| CORS `allow_all_origins=True` | `CORS_ALLOW_ALL_ORIGINS=False` enforced in base settings |
| Stack traces in 500 responses | `DEBUG=False` in production settings |

### Infrastructure Hardening
- **Redis**: Password-protected (`--requirepass`), internal network only
- **Celery Flower**: Basic auth (`flower --basic_auth=user:pass`), internal network only
- **Docker**: All services on internal backend network; no unnecessary port exposure
- **Production settings**: HSTS, secure cookies, HTTP-only cookies, admin-only API docs

## Security App (`apps/security/`)

### Middleware
- **SecurityHeadersMiddleware**: Adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cache-Control: no-store` for API endpoints
- **PathTraversalProtectionMiddleware**: Blocks `../`, `..\\`, `%2e%2e`, `%5c` patterns in URL paths
- **RequestSizeLimitMiddleware**: Rejects requests larger than 100MB

### File Validation (`file_validation.py`)
- Magic byte detection for DOCX, PPTX, XLSX, PDF, OLE2, ZIP, GZIP
- ZIP bomb protection: max 50 files, 1GB total uncompressed size, max 100MB per file
- Filename sanitization: strips path components, null bytes, dangerous characters
- Path traversal detection on file paths
- Dangerous extension list (`.exe`, `.bat`, `.sh`, `.ps1`, etc.)
- Max file sizes per format (PDF 50MB, DOCX 25MB, PPTX 50MB, XLSX 10MB)

### Log Security
- `StructuredFormatter`: JSON logging with sensitive field redaction
- Automatically redacts: `password`, `token`, `secret`, `api_key`, `authorization`, `cookie`, `credit_card`, `ssn`
- Request logging with correlation IDs, client IPs, user agents

## Test Results
- **59 security tests**: All passing
- **199 total backend tests**: All passing (security + monitoring + jobs + usage + files)
- **TypeScript**: 0 errors

## Threat Model Coverage
| Threat | Mitigation |
|--------|------------|
| Authentication bypass | JWT validation, token expiry, audience checking |
| IDOR | Ownership checks on all resource access |
| Path traversal | Middleware + filename sanitization + path validation |
| Command injection | No `shell=True` in subprocess calls; user input sanitized |
| ZIP bombs | File count, ratio, and size limits |
| XSS | Security headers; API returns JSON, not HTML |
| CSRF | DRF token auth; CORS restrictions |
| SQL injection | Django ORM only; no raw SQL with user input |
| DoS | Rate limiting (50/hour anon, 500/hour auth); request size limits |
| Credential leakage | Log redaction; no secrets in error responses; env-var-only config |

## Files Created/Modified
- `backend/apps/security/__init__.py` — App configuration
- `backend/apps/security/middleware.py` — SecurityHeadersMiddleware, PathTraversalProtectionMiddleware, RequestSizeLimitMiddleware
- `backend/apps/security/file_validation.py` — File validation utilities
- `backend/apps/security/tests.py` — 59 security tests
- `backend/config/settings/base.py` — Security middleware, CORS settings, CSP, Celery beat monitoring tasks
- `backend/config/settings/production.py` — DEBUG=False, HSTS, secure cookies, Sentry without PII
- `backend/.env.example` — Cleaned with placeholder values
- `docker-compose.yml` — Redis password-protected, not host-exposed; Flower auth + internal-only
