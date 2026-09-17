# Phase 44: Billing, Subscriptions & Quota Management

**Status:** COMPLETE
**Tests:** 156/156 passing
**App:** `apps/billing/`

## Architecture

```
apps/billing/
├── models.py              # Plan, PlanLimit, FeatureEntitlement, Subscription, WebhookEvent, Invoice, BillingAuditLog
├── entitlement_service.py  # EntitlementService - centralized plan/feature/quota resolution
├── quota_service.py        # BillingQuotaService - atomic quota enforcement
├── payment_provider.py     # PaymentProvider ABC, StripeProvider, MockPaymentProvider
├── webhook_service.py      # WebhookService - idempotent webhook processing
├── views.py               # API views (plans, subscriptions, checkout, webhooks, admin)
├── urls.py                # All routes under /api/billing/
├── admin.py               # All 7 models registered
├── apps.py                # BillingConfig
├── tests.py               # 156 tests across 45 tasks
└── migrations/
    ├── 0001_initial.py                    # 7 tables + indexes
    └── 0002_unique_provider_subscription_id.py
```

## 45 Tasks Implemented

### Tasks 1-6: Plan Architecture & Configuration
- **1. Architecture Audit:** Data-driven plan config, no hardcoded conditionals
- **2. Plan Model:** UUID PK, name, slug, price, currency, billing_interval, display_order
- **3. Plan Limits:** OneToOne with Plan - max_file_size, daily/monthly conversions, downloads, storage, concurrent jobs, pages per doc, batch size, API rate
- **4. Feature Entitlements:** Per-plan feature access (none/limited/full) with daily/monthly limits
- **5. Free Plan:** Configurable via DB (5 conversions/day, 10MB files, 1 concurrent job)
- **6. Pro Plan:** Configurable via DB (100 conversions/day, 100MB files, 5 concurrent jobs, OCR, AI)

### Tasks 7-10: Entitlement Service
- **7. Plan Versioning:** Plan records updated in-place, old subscriptions keep their limits
- **8. Entitlement Resolution:** `get_active_subscription` -> `get_current_plan` -> `get_plan_limits`
- **9. Feature Access:** `has_feature_access(user, 'ocr')` from plan's FeatureEntitlement
- **10. Feature Limits:** `get_feature_limit(user, 'ocr')` returns daily_limit from FeatureEntitlement

### Tasks 11-17: Quota Service
- **11. Quota Check:** `check_conversion_quota(user)` checks daily/monthly limits atomically
- **12. Reserve/Release:** `reserve_conversion` increments, `release_conversion` decrements
- **13. File Size Check:** Per-plan max_file_size enforcement
- **14. Storage Check:** Per-plan storage_limit enforcement
- **15. Concurrent Jobs:** Per-plan max_concurrent_jobs enforcement
- **16. Batch Limits:** Per-plan max_files_per_batch enforcement
- **17. Download Quota:** Per-plan daily_downloads enforcement with atomic increment

### Tasks 18-20: Payment Provider
- **18. Provider Interface:** Abstract `PaymentProvider` with create_checkout, cancel, verify_webhook
- **19. Stripe Provider:** Real Stripe integration (placeholder for production credentials)
- **20. Mock Provider:** In-memory provider for testing, deterministic responses

### Tasks 21-24: Checkout & Activation
- **21. Provider Implementation:** create_checkout_session, cancel_subscription, verify_webhook
- **22. Checkout Session:** Server-side plan resolution, no client price override
- **23. Checkout Security:** Price from DB, not request body; currency from plan
- **24. Subscription Activation:** Status transitions: pending -> active via webhook verification

### Tasks 25-30: Webhook Processing
- **25. Webhook Verification:** HMAC signature validation with provider secret
- **26. Idempotent Processing:** Event dedup via (provider, event_id) unique constraint
- **27. Checkout Handler:** Activate subscription on checkout.session.completed
- **28. Subscription Sync:** Handle subscription.updated/deleted for status sync
- **29. Invoice Handling:** Record paid/failed invoices, update subscription status
- **30. Refund Handling:** Update invoice status on charge.refunded events

### Tasks 31-33: Subscription Lifecycle
- **31. Upgrade Flow:** Change plan on subscription, limits update immediately
- **32. Downgrade Flow:** Change plan, data preserved, limits enforced at next action
- **33. Cancellation:** Cancel immediately or at period end, status = canceled/expired

### Tasks 34-35: Renewal & Payment Failure
- **34. Renewal:** Period end triggers renewal, create new invoice
- **35. Payment Failure:** Status -> past_due, grace period before downgrade/cancel

### Tasks 36-40: Security & Audit
- **36. Billing Security:** Owner-only access, no payment secrets exposed
- **37. Audit Logging:** 13 action types logged with actor, user, detail, IP
- **38. Admin Controls:** View subscriptions, webhooks, audit logs via admin endpoints
- **39. Invoice Management:** List/view invoices per user
- **40. Security Tests:** Price manipulation, IDOR, webhook forgery prevention

### Tasks 41-45: Concurrency, Regression & Documentation
- **41. Concurrency:** Concurrent checkout attempts handled safely
- **42. Quota Atomicity:** Atomic reserve/release prevents over-subscription
- **43. Dashboard Data:** Entitlements + quota summary endpoints
- **44. Full Regression:** All apps functional, 7 billing tables, 0 TS errors
- **45. Final Report:** Plans, entitlements, quotas, checkout, webhooks, invoices verified

## API Billing Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/billing/plans/` | List available plans |
| GET | `/api/billing/plans/<slug>/` | Plan details with limits & features |
| GET | `/api/billing/subscription/` | Current subscription status |
| POST | `/api/billing/checkout/` | Create Stripe checkout session |
| POST | `/api/billing/subscription/cancel/` | Cancel subscription |
| GET | `/api/billing/entitlements/` | Current feature entitlements |
| GET | `/api/billing/quota/` | Quota usage & remaining |
| GET | `/api/billing/invoices/` | Invoice history |
| POST | `/api/billing/webhook/` | Stripe webhook receiver |
| GET | `/api/billing/admin/subscriptions/` | All subscriptions (admin) |
| GET | `/api/billing/admin/webhook-events/` | Webhook events (admin) |
| GET | `/api/billing/admin/audit-log/` | Billing audit log (admin) |
| GET | `/api/billing/admin/health/` | Billing system health (admin) |

## Database Tables

| Table | Purpose |
|-------|---------|
| `billing_plans` | Subscription plans with pricing |
| `billing_plan_limits` | Per-plan resource limits (1:1 with plans) |
| `billing_feature_entitlements` | Per-plan feature access levels |
| `billing_subscriptions` | User subscriptions with status & periods |
| `billing_webhook_events` | Idempotent webhook event tracking |
| `billing_invoices` | Invoice records from payment provider |
| `billing_audit_logs` | Audit trail for all billing actions |

## Plan Defaults

| Resource | Free | Pro |
|----------|------|-----|
| Daily conversions | 5 | 100 |
| Monthly conversions | 50 | 3,000 |
| Daily downloads | 10 | 200 |
| Monthly downloads | 100 | 6,000 |
| Max file size | 10 MB | 100 MB |
| Storage limit | 100 MB | 5 GB |
| Concurrent jobs | 1 | 5 |
| Max pages/doc | 20 | 500 |
| Max batch size | 1 | 10 |
| API req/min | 30 | 120 |
| OCR | none | full |
| AI summarize | none | full |

## Subscription Status Flow

```
pending -> active (via checkout.session.completed webhook)
active -> past_due (payment failed)
active -> canceled (user cancels or admin)
past_due -> active (payment retry succeeds)
past_due -> canceled (grace period expires)
trialing -> active (trial ends)
```

## Billing Audit Actions

| Action | Description |
|--------|-------------|
| `checkout_created` | User initiated checkout |
| `subscription_created` | Subscription activated |
| `subscription_updated` | Subscription modified |
| `subscription_canceled` | Subscription canceled |
| `subscription_renewed` | Period renewed |
| `upgrade_initiated` | Plan upgrade requested |
| `downgrade_initiated` | Plan downgrade requested |
| `payment_succeeded` | Payment processed |
| `payment_failed` | Payment failed |
| `refund_issued` | Refund processed |
| `webhook_received` | Webhook received from provider |
| `webhook_processed` | Webhook processed successfully |
| `webhook_failed` | Webhook processing failed |
| `admin_action` | Admin override action |

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `BILLING_PROVIDER` | `mock` | Payment provider (mock/stripe) |
| `STRIPE_SECRET_KEY` | (empty) | Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | (empty) | Stripe webhook signing secret |
| `STRIPE_PUBLISHABLE_KEY` | (empty) | Stripe publishable key |

### Settings

```python
BILLING_PROVIDER = 'mock'  # or 'stripe' for production
STRIPE_SECRET_KEY = os.environ.get('STRIPE_SECRET_KEY', '')
STRIPE_WEBHOOK_SECRET = os.environ.get('STRIPE_WEBHOOK_SECRET', '')
```
