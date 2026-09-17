#!/usr/bin/env python
"""
PDFWorld Phase 41 - Load Test Script

Repeatable load testing for the PDFWorld API.
Usage:
    cd backend
    DJANGO_SECRET_KEY=test python manage.py shell < scripts/load_test.py
    # Or:
    DJANGO_SECRET_KEY=test python -c "
    import django; import os; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.base'); django.setup()
    from scripts.load_test import run_light_load_test; run_light_load_test()
    "
"""

import os
import sys
import time
import statistics

# Ensure Django is configured
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.base')
os.environ.setdefault('DJANGO_SECRET_KEY', 'test-secret-key-for-testing-minimum-50-chars-required')

import django
django.setup()

from django.test import Client
from apps.performance.load_tester import (
    LoadTester, LoadTestConfig, RequestResult, create_api_request_func,
)
from apps.performance.benchmarker import Benchmarker


def create_unauthenticated_client():
    """Create a test client without auth"""
    return Client()


def create_authenticated_client(user):
    """Create a test client with force_auth"""
    client = Client()
    client.force_login(user)
    return client


def health_check_request_func(user_id):
    """Health check endpoint request function"""
    client = create_unauthenticated_client()
    start = time.time()
    try:
        response = client.get('/api/health/live/')
        latency = (time.time() - start) * 1000
        return RequestResult(
            success=response.status_code < 400,
            latency_ms=latency,
            status_code=response.status_code,
            bytes_received=len(response.content),
        )
    except Exception as e:
        latency = (time.time() - start) * 1000
        return RequestResult(success=False, latency_ms=latency, error=str(e))


def api_health_deep_request_func(user_id):
    """Deep health check (includes DB)"""
    client = create_unauthenticated_client()
    start = time.time()
    try:
        response = client.get('/api/health/deep/')
        latency = (time.time() - start) * 1000
        return RequestResult(
            success=response.status_code < 400,
            latency_ms=latency,
            status_code=response.status_code,
        )
    except Exception as e:
        latency = (time.time() - start) * 1000
        return RequestResult(success=False, latency_ms=latency, error=str(e))


def metrics_request_func(user_id):
    """Metrics endpoint request function"""
    client = create_unauthenticated_client()
    start = time.time()
    try:
        response = client.get('/api/metrics/json/')
        latency = (time.time() - start) * 1000
        return RequestResult(
            success=response.status_code < 400,
            latency_ms=latency,
            status_code=response.status_code,
        )
    except Exception as e:
        latency = (time.time() - start) * 1000
        return RequestResult(success=False, latency_ms=latency, error=str(e))


def authenticated_endpoint_func(user_id):
    """Authenticated endpoint request"""
    from django.contrib.auth.models import User
    user, _ = User.objects.get_or_create(
        username=f'loadtest_user_{user_id}',
        defaults={'email': f'loadtest_{user_id}@test.com'}
    )
    client = create_authenticated_client(user)
    start = time.time()
    try:
        response = client.get('/api/usage/')
        latency = (time.time() - start) * 1000
        return RequestResult(
            success=response.status_code < 400,
            latency_ms=latency,
            status_code=response.status_code,
        )
    except Exception as e:
        latency = (time.time() - start) * 1000
        return RequestResult(success=False, latency_ms=latency, error=str(e))


def run_light_load_test():
    """Light load test: 10 concurrent users, 30s"""
    print("=" * 60)
    print("LIGHT LOAD TEST: 10 users, 30s duration")
    print("=" * 60)

    config = LoadTestConfig(
        test_type='light',
        concurrent_users=10,
        duration_seconds=30,
        ramp_up_seconds=3,
        requests_per_second=5,
        target_success_rate=0.95,
    )

    tester = LoadTester(config)
    result = tester.run(health_check_request_func)

    print(f"Total Requests: {result.total_requests}")
    print(f"Successful: {result.successful_requests}")
    print(f"Failed: {result.failed_requests}")
    print(f"Success Rate: {result.success_rate:.1%}")
    print(f"P50 Latency: {result.p50_latency_ms:.0f}ms")
    print(f"P95 Latency: {result.p95_latency_ms:.0f}ms")
    print(f"P99 Latency: {result.p99_latency_ms:.0f}ms")
    print(f"Max Latency: {result.max_latency_ms:.0f}ms")
    print(f"Throughput: {result.requests_per_second_actual:.1f} req/s")
    print(f"Passed: {result.passed}")
    print(f"Result ID: {result.id}")
    return result


def run_medium_load_test():
    """Medium load test: 50 concurrent users, 60s"""
    print("=" * 60)
    print("MEDIUM LOAD TEST: 50 users, 60s duration")
    print("=" * 60)

    config = LoadTestConfig(
        test_type='medium',
        concurrent_users=50,
        duration_seconds=60,
        ramp_up_seconds=10,
        requests_per_second=25,
        target_success_rate=0.90,
    )

    tester = LoadTester(config)
    result = tester.run(health_check_request_func)

    print(f"Total Requests: {result.total_requests}")
    print(f"Success Rate: {result.success_rate:.1%}")
    print(f"P50 Latency: {result.p50_latency_ms:.0f}ms")
    print(f"P95 Latency: {result.p95_latency_ms:.0f}ms")
    print(f"Throughput: {result.requests_per_second_actual:.1f} req/s")
    print(f"Passed: {result.passed}")
    return result


def run_api_benchmark():
    """Benchmark individual API endpoints"""
    print("=" * 60)
    print("API ENDPOINT BENCHMARK")
    print("=" * 60)

    benchmarker = Benchmarker()
    client = create_unauthenticated_client()

    endpoints = [
        ('health_live', 'get', '/api/health/live/'),
        ('health_check', 'get', '/api/health/'),
        ('health_deep', 'get', '/api/health/deep/'),
        ('metrics_json', 'get', '/api/metrics/json/'),
    ]

    for name, method, path in endpoints:
        print(f"\nBenchmarking: {name} ({path})")
        for _ in range(100):
            start = time.time()
            try:
                response = getattr(client, method)(path)
                latency = (time.time() - start) * 1000
                benchmarker.record_latency(name, latency)
            except Exception as e:
                benchmarker.record_error(name)

    print("\n" + "=" * 60)
    print("RESULTS")
    print("=" * 60)
    for name, result in benchmarker.get_all_results().items():
        print(f"\n{name}:")
        print(f"  P50: {result.p50:.0f}ms")
        print(f"  P95: {result.p95:.0f}ms")
        print(f"  P99: {result.p99:.0f}ms")
        print(f"  Avg: {result.avg:.0f}ms")
        print(f"  Max: {result.max_latency:.0f}ms")
        print(f"  Errors: {result.errors}/{result.total}")

    return benchmarker


if __name__ == '__main__':
    print("PDFWorld Load Testing Suite")
    print("Phase 41 - Performance & Scalability")
    print()

    if len(sys.argv) > 1:
        test_type = sys.argv[1]
        if test_type == 'light':
            run_light_load_test()
        elif test_type == 'medium':
            run_medium_load_test()
        elif test_type == 'benchmark':
            run_api_benchmark()
        else:
            print(f"Unknown test type: {test_type}")
            print("Usage: load_test.py [light|medium|benchmark]")
    else:
        # Default: run all
        run_api_benchmark()
        print("\n\n")
        run_light_load_test()
