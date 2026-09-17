"""
PDFWorld Performance App - Models

Performance snapshots, benchmarks, and regression tracking.
"""

import uuid
from django.db import models


class PerformanceSnapshot(models.Model):
    """Store performance measurement snapshots"""

    class MetricType(models.TextChoices):
        API_LATENCY = 'api_latency', 'API Latency'
        CONVERSION_LATENCY = 'conversion_latency', 'Conversion Latency'
        QUEUE_LATENCY = 'queue_latency', 'Queue Latency'
        UPLOAD_LATENCY = 'upload_latency', 'Upload Latency'
        STORAGE_LATENCY = 'storage_latency', 'Storage Latency'
        VALIDATION_LATENCY = 'validation_latency', 'Validation Latency'
        TOTAL_JOB_LATENCY = 'total_job_latency', 'Total Job Latency'
        SYSTEM_RESOURCE = 'system_resource', 'System Resource'
        LOAD_TEST = 'load_test', 'Load Test'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    metric_type = models.CharField(max_length=30, choices=MetricType.choices, db_index=True)
    name = models.CharField(max_length=200)
    environment = models.CharField(max_length=50, default='development')

    # Latency percentiles (milliseconds)
    p50_ms = models.FloatField(default=0)
    p95_ms = models.FloatField(default=0)
    p99_ms = models.FloatField(default=0)
    avg_ms = models.FloatField(default=0)
    max_ms = models.FloatField(default=0)
    min_ms = models.FloatField(default=0)

    # Throughput
    throughput_per_second = models.FloatField(default=0)
    total_requests = models.IntegerField(default=0)
    total_errors = models.IntegerField(default=0)
    error_rate = models.FloatField(default=0)

    # System resources (at time of measurement)
    cpu_percent = models.FloatField(null=True, blank=True)
    memory_percent = models.FloatField(null=True, blank=True)
    memory_used_mb = models.FloatField(null=True, blank=True)
    disk_io_read_mb = models.FloatField(null=True, blank=True)
    disk_io_write_mb = models.FloatField(null=True, blank=True)

    # Load test specific
    concurrent_users = models.IntegerField(null=True, blank=True)
    duration_seconds = models.FloatField(null=True, blank=True)
    success_rate = models.FloatField(null=True, blank=True)

    # Metadata
    details = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'performance_snapshots'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['metric_type', 'created_at']),
            models.Index(fields=['environment', 'metric_type']),
        ]

    def __str__(self):
        return f'{self.metric_type}: {self.name} ({self.created_at})'


class PerformanceThreshold(models.Model):
    """Performance regression thresholds"""

    class Severity(models.TextChoices):
        INFO = 'INFO', 'Info'
        WARNING = 'WARNING', 'Warning'
        CRITICAL = 'CRITICAL', 'Critical'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    metric_name = models.CharField(max_length=200, unique=True)
    metric_type = models.CharField(max_length=30, db_index=True)

    # Thresholds (milliseconds for latency)
    threshold_p50_ms = models.FloatField(null=True, blank=True)
    threshold_p95_ms = models.FloatField(null=True, blank=True)
    threshold_p99_ms = models.FloatField(null=True, blank=True)
    threshold_max_ms = models.FloatField(null=True, blank=True)
    threshold_error_rate = models.FloatField(null=True, blank=True)
    threshold_throughput_min = models.FloatField(null=True, blank=True)

    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.WARNING)
    enabled = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'performance_thresholds'

    def __str__(self):
        return f'{self.metric_name}: {self.severity}'


class LoadTestResult(models.Model):
    """Store load test results"""

    class TestType(models.TextChoices):
        LIGHT = 'light', 'Light Load'
        MEDIUM = 'medium', 'Medium Load'
        HEAVY = 'heavy', 'Heavy Load'
        SPIKE = 'spike', 'Spike Test'
        SOAK = 'soak', 'Soak Test'
        SUSTAINED = 'sustained', 'Sustained Load'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    test_type = models.CharField(max_length=20, choices=TestType.choices, db_index=True)
    environment = models.CharField(max_length=50, default='development')

    # Test configuration
    concurrent_users = models.IntegerField()
    duration_seconds = models.FloatField()
    requests_per_second = models.FloatField(null=True, blank=True)

    # Results
    total_requests = models.IntegerField(default=0)
    successful_requests = models.IntegerField(default=0)
    failed_requests = models.IntegerField(default=0)
    success_rate = models.FloatField(default=0)

    # Latency
    avg_latency_ms = models.FloatField(default=0)
    p50_latency_ms = models.FloatField(default=0)
    p95_latency_ms = models.FloatField(default=0)
    p99_latency_ms = models.FloatField(default=0)
    max_latency_ms = models.FloatField(default=0)

    # Throughput
    requests_per_second_actual = models.FloatField(default=0)
    bytes_sent = models.BigIntegerField(default=0)
    bytes_received = models.BigIntegerField(default=0)

    # System resources during test
    peak_cpu_percent = models.FloatField(null=True, blank=True)
    peak_memory_mb = models.FloatField(null=True, blank=True)
    peak_queue_depth = models.IntegerField(null=True, blank=True)

    # Errors
    error_breakdown = models.JSONField(default=dict, blank=True)

    # Metadata
    details = models.JSONField(default=dict, blank=True)
    passed = models.BooleanField(default=True)
    notes = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'load_test_results'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.test_type}: {self.concurrent_users} users @ {self.created_at}'


class ConversionBenchmark(models.Model):
    """Store conversion performance benchmarks"""

    class Format(models.TextChoices):
        DOCX = 'docx', 'DOCX'
        PPTX = 'pptx', 'PPTX'
        XLSX = 'xlsx', 'XLSX'
        XLS = 'xls', 'XLS'
        PDF = 'pdf', 'PDF'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    input_format = models.CharField(max_length=10, choices=Format.choices, db_index=True)
    job_type = models.CharField(max_length=30)

    # File characteristics
    file_size_bytes = models.BigIntegerField(default=0)
    page_count = models.IntegerField(null=True, blank=True)

    # Latency percentiles (ms)
    p50_ms = models.FloatField(default=0)
    p95_ms = models.FloatField(default=0)
    p99_ms = models.FloatField(default=0)
    avg_ms = models.FloatField(default=0)
    max_ms = models.FloatField(default=0)
    min_ms = models.FloatField(default=0)

    # Quality
    avg_quality_score = models.FloatField(null=True, blank=True)
    success_rate = models.FloatField(default=100)

    # Sample size
    sample_size = models.IntegerField(default=1)
    environment = models.CharField(max_length=50, default='development')

    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'conversion_benchmarks'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.input_format}: p50={self.p50_ms}ms p95={self.p95_ms}ms (n={self.sample_size})'
