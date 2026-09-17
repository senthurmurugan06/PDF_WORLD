from django.contrib import admin
from .models import PerformanceSnapshot, PerformanceThreshold, LoadTestResult, ConversionBenchmark


@admin.register(PerformanceSnapshot)
class PerformanceSnapshotAdmin(admin.ModelAdmin):
    list_display = ('name', 'metric_type', 'p50_ms', 'p95_ms', 'p99_ms', 'environment', 'created_at')
    list_filter = ('metric_type', 'environment')
    search_fields = ('name',)
    readonly_fields = ('created_at',)


@admin.register(PerformanceThreshold)
class PerformanceThresholdAdmin(admin.ModelAdmin):
    list_display = ('metric_name', 'metric_type', 'severity', 'enabled')
    list_filter = ('metric_type', 'severity', 'enabled')


@admin.register(LoadTestResult)
class LoadTestResultAdmin(admin.ModelAdmin):
    list_display = ('test_type', 'concurrent_users', 'success_rate', 'p95_latency_ms', 'passed', 'created_at')
    list_filter = ('test_type', 'passed', 'environment')
    readonly_fields = ('created_at',)


@admin.register(ConversionBenchmark)
class ConversionBenchmarkAdmin(admin.ModelAdmin):
    list_display = ('input_format', 'job_type', 'p50_ms', 'p95_ms', 'success_rate', 'sample_size', 'created_at')
    list_filter = ('input_format', 'environment')
    readonly_fields = ('created_at',)
