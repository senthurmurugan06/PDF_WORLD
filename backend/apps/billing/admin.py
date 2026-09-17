"""PDFWorld Billing Admin"""

from django.contrib import admin
from .models import (
    BillingAuditLog,
    FeatureEntitlement,
    Invoice,
    Plan,
    PlanLimit,
    Subscription,
    WebhookEvent,
)


class PlanLimitInline(admin.TabularInline):
    model = PlanLimit
    extra = 0


class FeatureEntitlementInline(admin.TabularInline):
    model = FeatureEntitlement
    extra = 0


@admin.register(Plan)
class PlanAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'slug', 'price', 'currency', 'billing_interval', 'active', 'display_order']
    list_filter = ['active', 'billing_interval', 'currency']
    prepopulated_fields = {'slug': ('name',)}
    inlines = [PlanLimitInline, FeatureEntitlementInline]


@admin.register(PlanLimit)
class PlanLimitAdmin(admin.ModelAdmin):
    list_display = ['id', 'plan', 'max_file_size', 'daily_conversions', 'monthly_conversions', 'storage_limit']
    list_filter = ['plan']


@admin.register(FeatureEntitlement)
class FeatureEntitlementAdmin(admin.ModelAdmin):
    list_display = ['id', 'plan', 'feature_key', 'access_level', 'daily_limit']
    list_filter = ['plan', 'access_level']


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'plan', 'status', 'provider', 'current_period_end', 'created_at']
    list_filter = ['status', 'provider']
    search_fields = ['user__username', 'provider_subscription_id']
    readonly_fields = ['id', 'created_at', 'updated_at']


@admin.register(WebhookEvent)
class WebhookEventAdmin(admin.ModelAdmin):
    list_display = ['id', 'provider', 'event_type', 'event_id', 'status', 'received_at']
    list_filter = ['provider', 'status']
    readonly_fields = ['id', 'received_at']


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ['id', 'user', 'provider_invoice_id', 'amount', 'currency', 'status', 'invoice_date']
    list_filter = ['status', 'provider']
    readonly_fields = ['id', 'created_at']


@admin.register(BillingAuditLog)
class BillingAuditLogAdmin(admin.ModelAdmin):
    list_display = ['id', 'action', 'user', 'created_at']
    list_filter = ['action']
    readonly_fields = ['id', 'created_at']
