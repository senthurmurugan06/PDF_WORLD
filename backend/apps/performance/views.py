"""
PDFWorld Performance App - Views

Performance dashboard API, benchmark endpoints, and load test triggers.
"""

import logging
import time
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from django.db.models import Avg, Max, Min, Count, Q
from django.utils import timezone
from datetime import timedelta

from .models import PerformanceSnapshot, PerformanceThreshold, LoadTestResult, ConversionBenchmark
from .benchmarker import get_system_resources, get_redis_stats, get_database_stats
from .backpressure import backpressure_controller

logger = logging.getLogger('performance')


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def performance_dashboard(request):
    """
    Performance dashboard overview.
    GET /api/performance/dashboard/
    """
    now = timezone.now()
    last_hour = now - timedelta(hours=1)
    last_day = now - timedelta(days=1)

    # Recent snapshots
    recent_snapshots = PerformanceSnapshot.objects.filter(
        created_at__gte=last_hour
    ).order_by('-created_at')[:20]

    # System resources
    resources = get_system_resources()
    redis_stats = get_redis_stats()
    db_stats = get_database_stats()

    # Backpressure status
    bp_status = backpressure_controller.get_status()

    # Load test results
    recent_load_tests = LoadTestResult.objects.filter(
        created_at__gte=last_day
    ).order_by('-created_at')[:10]

    return Response({
        'system': resources,
        'redis': redis_stats,
        'database': db_stats,
        'backpressure': bp_status,
        'recent_snapshots': [{
            'name': s.name,
            'metric_type': s.metric_type,
            'p50_ms': s.p50_ms,
            'p95_ms': s.p95_ms,
            'p99_ms': s.p99_ms,
            'created_at': s.created_at.isoformat(),
        } for s in recent_snapshots],
        'recent_load_tests': [{
            'test_type': lt.test_type,
            'concurrent_users': lt.concurrent_users,
            'success_rate': lt.success_rate,
            'p95_latency_ms': lt.p95_latency_ms,
            'passed': lt.passed,
            'created_at': lt.created_at.isoformat(),
        } for lt in recent_load_tests],
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def performance_benchmarks(request):
    """
    Get all performance benchmarks.
    GET /api/performance/benchmarks/
    """
    metric_type = request.query_params.get('metric_type')
    hours = int(request.query_params.get('hours', 24))
    since = timezone.now() - timedelta(hours=hours)

    queryset = PerformanceSnapshot.objects.filter(created_at__gte=since)
    if metric_type:
        queryset = queryset.filter(metric_type=metric_type)

    snapshots = queryset.order_by('-created_at')[:100]

    return Response({
        'count': len(snapshots),
        'results': [s.to_dict() if hasattr(s, 'to_dict') else {
            'name': s.name,
            'metric_type': s.metric_type,
            'p50_ms': s.p50_ms,
            'p95_ms': s.p95_ms,
            'p99_ms': s.p99_ms,
            'avg_ms': s.avg_ms,
            'max_ms': s.max_ms,
            'throughput': s.throughput_per_second,
            'created_at': s.created_at.isoformat(),
        } for s in snapshots],
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def performance_regression_check(request):
    """
    Check for performance regressions against thresholds.
    GET /api/performance/regression/
    """
    thresholds = PerformanceThreshold.objects.filter(enabled=True)
    regressions = []

    for threshold in thresholds:
        latest = PerformanceSnapshot.objects.filter(
            metric_type=threshold.metric_type,
            name=threshold.metric_name,
        ).order_by('-created_at').first()

        if not latest:
            continue

        issues = []

        if threshold.threshold_p95_ms and latest.p95_ms > threshold.threshold_p95_ms:
            issues.append({
                'metric': 'p95_ms',
                'actual': latest.p95_ms,
                'threshold': threshold.threshold_p95_ms,
                'exceeded_by': latest.p95_ms - threshold.threshold_p95_ms,
            })

        if threshold.threshold_error_rate and latest.error_rate > threshold.threshold_error_rate:
            issues.append({
                'metric': 'error_rate',
                'actual': latest.error_rate,
                'threshold': threshold.threshold_error_rate,
            })

        if threshold.threshold_throughput_min and latest.throughput_per_second < threshold.threshold_throughput_min:
            issues.append({
                'metric': 'throughput',
                'actual': latest.throughput_per_second,
                'threshold': threshold.threshold_throughput_min,
            })

        if issues:
            regressions.append({
                'metric_name': threshold.metric_name,
                'severity': threshold.severity,
                'issues': issues,
                'snapshot_time': latest.created_at.isoformat(),
            })

    return Response({
        'has_regressions': len(regressions) > 0,
        'regression_count': len(regressions),
        'regressions': regressions,
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def conversion_benchmarks(request):
    """
    Get conversion performance benchmarks.
    GET /api/performance/conversions/
    """
    input_format = request.query_params.get('format')
    queryset = ConversionBenchmark.objects.all()

    if input_format:
        queryset = queryset.filter(input_format=input_format)

    benchmarks = queryset.order_by('-created_at')[:50]

    return Response({
        'count': len(benchmarks),
        'results': [{
            'input_format': b.input_format,
            'job_type': b.job_type,
            'file_size_bytes': b.file_size_bytes,
            'page_count': b.page_count,
            'p50_ms': b.p50_ms,
            'p95_ms': b.p95_ms,
            'p99_ms': b.p99_ms,
            'avg_ms': b.avg_ms,
            'max_ms': b.max_ms,
            'success_rate': b.success_rate,
            'sample_size': b.sample_size,
            'avg_quality_score': b.avg_quality_score,
            'created_at': b.created_at.isoformat(),
        } for b in benchmarks],
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def load_test_history(request):
    """
    Get load test history.
    GET /api/performance/load-tests/
    """
    test_type = request.query_params.get('type')
    queryset = LoadTestResult.objects.all()

    if test_type:
        queryset = queryset.filter(test_type=test_type)

    tests = queryset.order_by('-created_at')[:20]

    return Response({
        'count': len(tests),
        'results': [{
            'id': str(t.id),
            'test_type': t.test_type,
            'concurrent_users': t.concurrent_users,
            'duration_seconds': t.duration_seconds,
            'total_requests': t.total_requests,
            'success_rate': t.success_rate,
            'p50_latency_ms': t.p50_latency_ms,
            'p95_latency_ms': t.p95_latency_ms,
            'p99_latency_ms': t.p99_latency_ms,
            'requests_per_second_actual': t.requests_per_second_actual,
            'passed': t.passed,
            'created_at': t.created_at.isoformat(),
        } for t in tests],
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
def trigger_benchmark(request):
    """
    Trigger a performance benchmark.
    POST /api/performance/benchmark/
    """
    from django.test import Client
    from .benchmarker import measure_api_endpoint

    benchmark_type = request.data.get('type', 'api_health')
    iterations = int(request.data.get('iterations', 50))

    client = Client()

    if benchmark_type == 'api_health':
        result = measure_api_endpoint(None, client, 'get', '/api/health/live/', iterations=iterations)
    elif benchmark_type == 'api_metrics':
        result = measure_api_endpoint(None, client, 'get', '/api/metrics/json/', iterations=iterations)
    else:
        return Response(
            {'error': f'Unknown benchmark type: {benchmark_type}'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        'benchmark_type': benchmark_type,
        'iterations': iterations,
        'result': result.to_dict(),
    })


@api_view(['GET'])
@permission_classes([IsAdminUser])
def system_resources(request):
    """
    Get current system resources.
    GET /api/performance/resources/
    """
    return Response({
        'system': get_system_resources(),
        'redis': get_redis_stats(),
        'database': get_database_stats(),
    })
