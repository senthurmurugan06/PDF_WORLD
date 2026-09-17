"""PDFWorld Billing URLs"""

from django.urls import path
from . import views

app_name = 'billing'

urlpatterns = [
    # Plans (public)
    path('plans/', views.plan_list, name='plan-list'),
    path('plans/<slug:slug>/', views.plan_detail, name='plan-detail'),

    # Subscription (authenticated)
    path('subscription/status/', views.subscription_status, name='subscription-status'),
    path('subscription/checkout/', views.create_checkout, name='create-checkout'),
    path('subscription/cancel/', views.cancel_subscription, name='cancel-subscription'),

    # Entitlements & Quota
    path('entitlements/', views.entitlements, name='entitlements'),
    path('quota/', views.quota_status, name='quota-status'),

    # Invoices
    path('invoices/', views.invoice_list, name='invoice-list'),

    # Webhook (no auth - verified by signature)
    path('webhook/<str:provider>/', views.webhook_endpoint, name='webhook-endpoint'),

    # Admin
    path('admin/subscriptions/', views.admin_subscriptions, name='admin-subscriptions'),
    path('admin/webhooks/', views.admin_webhook_events, name='admin-webhooks'),
    path('admin/audit/', views.admin_billing_audit, name='admin-billing-audit'),
    path('admin/health/', views.admin_billing_health, name='admin-billing-health'),
]
