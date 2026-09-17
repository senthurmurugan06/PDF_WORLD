"""
PDFWorld Billing - Models

Plans, subscriptions, invoices, webhooks, and entitlements.
Data-driven configuration, not hardcoded conditionals.
"""

import uuid
from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator
from django.utils import timezone


class Plan(models.Model):
    """Subscription plan - data-driven, not hardcoded"""

    class BillingInterval(models.TextChoices):
        MONTHLY = 'monthly', 'Monthly'
        YEARLY = 'yearly', 'Yearly'
        LIFETIME = 'lifetime', 'Lifetime'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True, max_length=50)
    description = models.TextField(blank=True, default='')
    active = models.BooleanField(default=True, db_index=True)
    price = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        validators=[MinValueValidator(0)]
    )
    currency = models.CharField(max_length=3, default='USD')
    billing_interval = models.CharField(
        max_length=20, choices=BillingInterval.choices, default=BillingInterval.MONTHLY
    )
    display_order = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'billing_plans'
        ordering = ['display_order', 'price']

    def __str__(self):
        return f'{self.name} (${self.price}/{self.billing_interval})'


class PlanLimit(models.Model):
    """Configurable limits per plan - extensible without code changes"""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    plan = models.OneToOneField(Plan, on_delete=models.CASCADE, related_name='limits')

    # File limits
    max_file_size = models.BigIntegerField(
        default=10 * 1024 * 1024,
        help_text='Max file size in bytes'
    )
    max_files_per_batch = models.IntegerField(default=1)

    # Conversion quotas
    daily_conversions = models.IntegerField(default=10)
    monthly_conversions = models.IntegerField(default=100)

    # Download quotas
    daily_downloads = models.IntegerField(default=20)
    monthly_downloads = models.IntegerField(default=200)

    # Storage
    storage_limit = models.BigIntegerField(
        default=500 * 1024 * 1024,
        help_text='Total storage limit in bytes'
    )

    # Concurrency
    max_concurrent_jobs = models.IntegerField(default=1)

    # Document limits
    max_pages_per_document = models.IntegerField(default=50)

    # API limits
    api_requests_per_minute = models.IntegerField(default=30)
    api_requests_per_day = models.IntegerField(default=1000)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'billing_plan_limits'

    def __str__(self):
        return f'Limits for {self.plan.name}'


class FeatureEntitlement(models.Model):
    """Feature access per plan - extensible"""

    class AccessLevel(models.TextChoices):
        NONE = 'none', 'No Access'
        LIMITED = 'limited', 'Limited'
        FULL = 'full', 'Full Access'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    plan = models.ForeignKey(Plan, on_delete=models.CASCADE, related_name='feature_entitlements')
    feature_key = models.CharField(max_length=100, db_index=True)
    access_level = models.CharField(
        max_length=20, choices=AccessLevel.choices, default=AccessLevel.NONE
    )
    daily_limit = models.IntegerField(null=True, blank=True)
    monthly_limit = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = 'billing_feature_entitlements'
        unique_together = [('plan', 'feature_key')]

    def __str__(self):
        return f'{self.plan.name}: {self.feature_key} = {self.access_level}'


class Subscription(models.Model):
    """User subscription with payment provider integration"""

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        TRIALING = 'trialing', 'Trialing'
        ACTIVE = 'active', 'Active'
        PAST_DUE = 'past_due', 'Past Due'
        PAUSED = 'paused', 'Paused'
        CANCELED = 'canceled', 'Canceled'
        EXPIRED = 'expired', 'Expired'

    class Provider(models.TextChoices):
        STRIPE = 'stripe', 'Stripe'
        MANUALLY = 'manually', 'Manually Created'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='subscriptions')
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT, related_name='subscriptions')

    # Provider integration
    provider = models.CharField(max_length=20, choices=Provider.choices, default=Provider.STRIPE)
    provider_subscription_id = models.CharField(max_length=255, blank=True, default='', db_index=True, unique=True)

    # Status
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)

    # Billing period
    current_period_start = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)

    # Cancellation
    cancel_at_period_end = models.BooleanField(default=False)
    canceled_at = models.DateTimeField(null=True, blank=True)

    # Trial
    trial_start = models.DateTimeField(null=True, blank=True)
    trial_end = models.DateTimeField(null=True, blank=True)

    # Metadata
    metadata = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'billing_subscriptions'
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['status', 'current_period_end']),
        ]

    def __str__(self):
        return f'{self.user.username}: {self.plan.name} ({self.status})'

    @property
    def is_active(self):
        return self.status in (self.Status.ACTIVE, self.Status.TRIALING)

    @property
    def is_expired(self):
        if self.current_period_end:
            return timezone.now() > self.current_period_end
        return False


class WebhookEvent(models.Model):
    """Payment provider webhook event tracking - idempotent processing"""

    class Status(models.TextChoices):
        RECEIVED = 'received', 'Received'
        PROCESSING = 'processing', 'Processing'
        PROCESSED = 'processed', 'Processed'
        FAILED = 'failed', 'Failed'
        IGNORED = 'ignored', 'Ignored'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=20, db_index=True)
    event_id = models.CharField(max_length=255, db_index=True)
    event_type = models.CharField(max_length=100, db_index=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.RECEIVED)

    # Payload
    payload_hash = models.CharField(max_length=64, blank=True, default='')

    # Processing
    processed_at = models.DateTimeField(null=True, blank=True)
    error_message = models.TextField(blank=True, default='')
    retry_count = models.IntegerField(default=0)

    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'billing_webhook_events'
        unique_together = [('provider', 'event_id')]
        indexes = [
            models.Index(fields=['provider', 'event_type']),
            models.Index(fields=['status', 'received_at']),
        ]

    def __str__(self):
        return f'{self.provider}:{self.event_type} [{self.status}]'


class Invoice(models.Model):
    """Invoice records from payment provider"""

    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        OPEN = 'open', 'Open'
        PAID = 'paid', 'Paid'
        UNCOLLECTIBLE = 'uncollectible', 'Uncollectible'
        VOID = 'void', 'Void'
        REFUNDED = 'refunded', 'Refunded'
        PARTIALLY_REFUNDED = 'partially_refunded', 'Partially Refunded'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='invoices')
    subscription = models.ForeignKey(
        Subscription, on_delete=models.SET_NULL, null=True, blank=True, related_name='invoices'
    )

    # Provider info
    provider = models.CharField(max_length=20, default='stripe')
    provider_invoice_id = models.CharField(max_length=255, blank=True, default='', db_index=True)

    # Amounts
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, default='USD')
    tax = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    # Status
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)

    # Period
    period_start = models.DateTimeField(null=True, blank=True)
    period_end = models.DateTimeField(null=True, blank=True)
    invoice_date = models.DateTimeField(default=timezone.now)

    # URLs
    hosted_invoice_url = models.URLField(blank=True, default='')
    invoice_pdf_url = models.URLField(blank=True, default='')

    # Refund info
    refund_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    refund_reason = models.TextField(blank=True, default='')

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'billing_invoices'
        ordering = ['-invoice_date']
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['invoice_date']),
        ]

    def __str__(self):
        return f'Invoice {self.provider_invoice_id}: ${self.total} ({self.status})'


class BillingAuditLog(models.Model):
    """Audit trail for all billing actions"""

    class Action(models.TextChoices):
        CHECKOUT_CREATED = 'checkout_created', 'Checkout Created'
        SUBSCRIPTION_CREATED = 'subscription_created', 'Subscription Created'
        SUBSCRIPTION_UPDATED = 'subscription_updated', 'Subscription Updated'
        SUBSCRIPTION_CANCELED = 'subscription_canceled', 'Subscription Canceled'
        SUBSCRIPTION_RENEWED = 'subscription_renewed', 'Subscription Renewed'
        UPGRADE_INITIATED = 'upgrade_initiated', 'Upgrade Initiated'
        DOWNGRADE_INITIATED = 'downgrade_initiated', 'Downgrade Initiated'
        PAYMENT_SUCCEEDED = 'payment_succeeded', 'Payment Succeeded'
        PAYMENT_FAILED = 'payment_failed', 'Payment Failed'
        REFUND_ISSUED = 'refund_issued', 'Refund Issued'
        WEBHOOK_RECEIVED = 'webhook_received', 'Webhook Received'
        WEBHOOK_PROCESSED = 'webhook_processed', 'Webhook Processed'
        WEBHOOK_FAILED = 'webhook_failed', 'Webhook Failed'
        ADMIN_ACTION = 'admin_action', 'Admin Action'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    action = models.CharField(max_length=30, choices=Action.choices, db_index=True)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    subscription = models.ForeignKey(
        Subscription, on_delete=models.SET_NULL, null=True, blank=True
    )
    actor = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='billing_audit_actions'
    )
    detail = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'billing_audit_logs'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['action', 'created_at']),
            models.Index(fields=['user', 'created_at']),
        ]

    def __str__(self):
        return f'{self.action} [{self.created_at}]'
