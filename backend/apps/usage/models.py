"""
PDFWorld Usage App - Models

Enhanced models for plan quotas, usage records, and rate limiting.
"""

from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone


class UserUsage(models.Model):
    """Daily usage tracking for users"""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='usage')
    date = models.DateField(default=timezone.now)

    # Usage metrics
    conversions_count = models.IntegerField(default=0)
    successful_conversions = models.IntegerField(default=0)
    failed_conversions = models.IntegerField(default=0)
    total_input_bytes = models.BigIntegerField(default=0)
    total_output_bytes = models.BigIntegerField(default=0)
    pages_processed = models.IntegerField(default=0)
    conversion_failures = models.IntegerField(default=0)
    downloads_count = models.IntegerField(default=0)
    storage_used_bytes = models.BigIntegerField(default=0)

    # Format usage breakdown
    format_usage = models.JSONField(default=dict, blank=True)

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'usage_user_usage'
        verbose_name = 'User Usage'
        verbose_name_plural = 'User Usage'
        unique_together = ['user', 'date']
        ordering = ['-date']

    def __str__(self):
        return f"{self.user.email} - {self.date}: {self.conversions_count} conversions"

    def increment_usage(self, input_bytes=0, output_bytes=0, pages=0, format_type=None):
        """Increment usage counters"""
        self.conversions_count += 1
        self.total_input_bytes += input_bytes
        self.total_output_bytes += output_bytes
        self.pages_processed += pages

        if format_type:
            if not self.format_usage:
                self.format_usage = {}
            self.format_usage[format_type] = self.format_usage.get(format_type, 0) + 1

        self.save(update_fields=[
            'conversions_count', 'total_input_bytes', 'total_output_bytes',
            'pages_processed', 'format_usage', 'updated_at'
        ])

    def increment_failures(self):
        """Increment failure count"""
        self.conversion_failures += 1
        self.failed_conversions += 1
        self.save(update_fields=['conversion_failures', 'failed_conversions', 'updated_at'])

    def increment_success(self):
        """Increment success count"""
        self.successful_conversions += 1
        self.save(update_fields=['successful_conversions', 'updated_at'])


class UsageLimit(models.Model):
    """Usage limits per plan - fully configurable"""

    PLAN_CHOICES = [
        ('free', 'Free'),
        ('pro', 'Pro'),
        ('business', 'Business'),
    ]

    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, unique=True)

    # Daily limits
    max_daily_conversions = models.IntegerField(default=10)
    max_monthly_conversions = models.IntegerField(default=200)
    max_file_size_bytes = models.BigIntegerField(default=10 * 1024 * 1024)  # 10MB

    # Storage limits
    max_storage_bytes = models.BigIntegerField(default=500 * 1024 * 1024)  # 500MB

    # Concurrency
    max_concurrent_jobs = models.IntegerField(default=1)

    # Rate limits (requests per minute)
    requests_per_minute = models.IntegerField(default=60)
    conversion_requests_per_minute = models.IntegerField(default=10)
    upload_requests_per_minute = models.IntegerField(default=20)

    # Features
    enabled = models.BooleanField(default=True)
    has_ocr = models.BooleanField(default=False)
    has_batch_processing = models.BooleanField(default=False)
    has_api_access = models.BooleanField(default=False)

    # Allowed formats
    allowed_formats = models.JSONField(default=list, blank=True)

    class Meta:
        db_table = 'usage_limits'
        verbose_name = 'Usage Limit'
        verbose_name_plural = 'Usage Limits'

    def __str__(self):
        return f"{self.plan}: {self.max_daily_conversions} conversions/day"

    @classmethod
    def get_for_plan(cls, plan):
        """Get usage limits for a plan.
        
        These defaults match Phase 37 Task 1 requirements:
        - FREE: 20 daily, 300 monthly, 200MB file, 1 concurrent, 60 RPM
        - PRO: 200 daily, 5000 monthly, 500MB file, 3 concurrent, 120 RPM
        - BUSINESS: Fully configurable
        """
        defaults = {
            'free': {
                'max_daily_conversions': 20,
                'max_monthly_conversions': 300,
                'max_file_size_bytes': 200 * 1024 * 1024,
                'max_storage_bytes': 500 * 1024 * 1024,
                'max_concurrent_jobs': 1,
                'requests_per_minute': 60,
                'conversion_requests_per_minute': 10,
                'upload_requests_per_minute': 20,
                'has_ocr': False,
                'has_batch_processing': False,
                'has_api_access': False,
                'allowed_formats': ['pdf', 'docx', 'pptx', 'xlsx'],
            },
            'pro': {
                'max_daily_conversions': 200,
                'max_monthly_conversions': 5000,
                'max_file_size_bytes': 500 * 1024 * 1024,
                'max_storage_bytes': 5 * 1024 * 1024 * 1024,
                'max_concurrent_jobs': 3,
                'requests_per_minute': 120,
                'conversion_requests_per_minute': 30,
                'upload_requests_per_minute': 60,
                'has_ocr': True,
                'has_batch_processing': True,
                'has_api_access': False,
                'allowed_formats': ['pdf', 'docx', 'pptx', 'xlsx', 'xls', 'odt', 'odp', 'ods'],
            },
            'business': {
                'max_daily_conversions': 1000,
                'max_monthly_conversions': 20000,
                'max_file_size_bytes': 100 * 1024 * 1024,
                'max_storage_bytes': 50 * 1024 * 1024 * 1024,
                'max_concurrent_jobs': 10,
                'requests_per_minute': 300,
                'conversion_requests_per_minute': 60,
                'upload_requests_per_minute': 120,
                'has_ocr': True,
                'has_batch_processing': True,
                'has_api_access': True,
                'allowed_formats': ['pdf', 'docx', 'pptx', 'xlsx', 'xls', 'odt', 'odp', 'ods', 'rtf', 'html', 'csv'],
            },
        }

        obj, _ = cls.objects.get_or_create(
            plan=plan,
            defaults=defaults.get(plan, defaults['free'])
        )
        return obj


class UsageRecord(models.Model):
    """Detailed daily usage record per user"""

    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='usage_records')
    date = models.DateField(default=timezone.now, db_index=True)

    # Conversion metrics
    conversions = models.IntegerField(default=0)
    successful_conversions = models.IntegerField(default=0)
    failed_conversions = models.IntegerField(default=0)
    pages_processed = models.IntegerField(default=0)

    # Byte metrics
    bytes_uploaded = models.BigIntegerField(default=0)
    bytes_downloaded = models.BigIntegerField(default=0)

    # API metrics
    api_requests = models.IntegerField(default=0)

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'usage_records'
        verbose_name = 'Usage Record'
        verbose_name_plural = 'Usage Records'
        unique_together = ['user', 'date']
        ordering = ['-date']

    def __str__(self):
        return f"{self.user.email} - {self.date}: {self.conversions} conversions, {self.api_requests} API requests"
